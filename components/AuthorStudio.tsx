"use client";

import { baseInCompound, composeAu, composeFor, type ComposeInfo } from "@/lib/composeTrace";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { Lesson, NormalizedPoint } from "@/lib/types";
import {
  TRACE_CANVAS_ASPECT,
  countStrokePoints,
  normalizePath,
  simplifyNormalizedPath,
  toPixelPath,
  type PixelPoint,
} from "@/lib/trace";
import {
  extensionForMime,
  isRecordingSupported,
  startRecording,
  type RecordedAudio,
  type RecordingHandle,
} from "@/lib/audio";
import TraceTask from "@/components/TraceTask";
import { Button, Card } from "@/components/ui";

/**
 * Author Studio — records normalized multi-stroke trace paths and reference
 * audio for lessons. Uses the exact same canvas geometry (TRACE_CANVAS_ASPECT,
 * dpr scaling) as the learner-facing trace screen, so a path recorded here
 * lands identically on every device. Each lift-and-touch begins a new stroke,
 * so multi-stroke letters (ஐ, ஔ, ...) can be authored naturally.
 */

export interface AuthorStudioProps {
  lessons: Lesson[];
  /** Compound letters that can be built from the base letter + one sign. */
  compose?: Record<string, ComposeInfo>;
  /** Per row: the sign strokes it was built from (for "Rebuild"). */
  signSources?: Record<string, { from: string; strokes: NormalizedPoint[][] }>;
}

type StudioMode = "record" | "test";
type TestOutcome = "passed" | "failed" | null;
type SaveState = "idle" | "saving" | "saved" | "error";

interface LessonStatus {
  id: string;
  glyph: string;
  order: number;
  hasTrace: boolean;
  points: number;
}

/** Author password lives in sessionStorage only (never in the repo/bundle). */
const PASSWORD_STORAGE_KEY = "serpent_author_password";

const PREVIEW_DURATION_MS = 2200;
const STROKE_COLOR = "#F5A94B"; // serpent
const START_DOT_COLOR = "#2E5B3E"; // forest
const GLYPH_COLOR = "rgba(46, 91, 62, 0.12)"; // faint forest
const CANVAS_BG = "#FAF6EC"; // cream-soft
const FALLBACK_FONT = '"Noto Sans Tamil", "Latha", system-ui, sans-serif';

/** True when a stroke never moved more than ~2% of the canvas: a tap. */
function isTap(points: readonly (readonly [number, number])[]): boolean {
  const [x0, y0] = points[0] ?? [0, 0];
  return points.every(([x, y]) => Math.hypot(x - x0, y - y0) < 0.02);
}

export default function AuthorStudio({ lessons, compose = {}, signSources = {} }: AuthorStudioProps) {
  const [selectedId, setSelectedId] = useState<string>(lessons[0]?.id ?? "");
  /** Committed strokes for the current recording (multi-stroke). */
  const [strokes, setStrokes] = useState<NormalizedPoint[][]>([]);
  const [mode, setMode] = useState<StudioMode>("record");
  const [testOutcome, setTestOutcome] = useState<TestOutcome>(null);
  const [testKey, setTestKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ w: 0, h: 0 });
  const [fontFamily, setFontFamily] = useState<string>(FALLBACK_FONT);
  const [fontsReady, setFontsReady] = useState(false);

  // Audio recorder state
  const [recordingSupported, setRecordingSupported] = useState<boolean | null>(
    null,
  );
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recording, setRecording] = useState<RecordedAudio | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioSaveState, setAudioSaveState] = useState<SaveState>("idle");
  const [audioSaveMessage, setAudioSaveMessage] = useState<string | null>(null);
  /** Audio URLs saved this session (lessons prop only refreshes on redeploy). */
  const [savedAudio, setSavedAudio] = useState<Record<string, string>>({});

  // Auto-sync state (status board + one-tap save to GitHub)
  const [traceStatus, setTraceStatus] = useState<LessonStatus[] | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [authorPassword, setAuthorPassword] = useState<string>("");
  const [passwordInput, setPasswordInput] = useState<string>("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Refs for hot paths / cleanup
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fontProbeRef = useRef<HTMLSpanElement | null>(null);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const pointsRef = useRef<PixelPoint[]>([]);
  const isDrawingRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const audioHandleRef = useRef<RecordingHandle | null>(null);
  const recordingRef = useRef<RecordedAudio | null>(null);
  const playbackRef = useRef<HTMLAudioElement | null>(null);

  const selectedLesson =
    lessons.find((lesson) => lesson.id === selectedId) ?? lessons[0] ?? null;

  const recordedPointCount = countStrokePoints(strokes);
  const hasRecording = strokes.length > 0;

  /* ---------------------------------------------------------------- */
  /* Canvas drawing                                                    */
  /* ---------------------------------------------------------------- */

  const strokePoints = useCallback(
    (ctx: CanvasRenderingContext2D, pts: readonly PixelPoint[]) => {
      if (pts.length === 0) return;
      ctx.strokeStyle = STROKE_COLOR;
      ctx.fillStyle = STROKE_COLOR;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, 2, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
      // Start marker so each stroke's direction is obvious to the author.
      ctx.fillStyle = START_DOT_COLOR;
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, 5, 0, Math.PI * 2);
      ctx.fill();
    },
    [],
  );

  /** Draw the glyph background and a given set of pixel-space strokes. */
  const drawScene = useCallback(
    (strokesPx: ReadonlyArray<readonly PixelPoint[]>) => {
      const canvas = canvasRef.current;
      const { w, h, dpr } = sizeRef.current;
      if (!canvas || w === 0 || h === 0 || !selectedLesson) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = CANVAS_BG;
      ctx.fillRect(0, 0, w, h);

      // Large faint glyph filling ~80% of the canvas height.
      let size = h * 0.8;
      ctx.font = `700 ${size}px ${fontFamily}`;
      const width = ctx.measureText(selectedLesson.glyph).width;
      if (width > w * 0.9) {
        size = (size * (w * 0.9)) / width;
        ctx.font = `700 ${size}px ${fontFamily}`;
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = GLYPH_COLOR;
      ctx.fillText(selectedLesson.glyph, w / 2, h / 2);

      for (const stroke of strokesPx) strokePoints(ctx, stroke);
    },
    [selectedLesson, fontFamily, strokePoints],
  );

  const strokesToPx = useCallback((list: NormalizedPoint[][]): PixelPoint[][] => {
    const { w, h } = sizeRef.current;
    return list.map((s) => toPixelPath(s, w, h));
  }, []);

  /** Redraw the committed strokes (used outside an active gesture). */
  const redraw = useCallback(() => {
    drawScene(strokesToPx(strokes));
  }, [drawScene, strokesToPx, strokes]);

  // Resolve the Tamil webfont for ctx.font, and redraw once fonts load.
  useEffect(() => {
    const probe = fontProbeRef.current;
    if (probe) {
      const family = getComputedStyle(probe).fontFamily;
      if (family) setFontFamily(family);
    }
    let cancelled = false;
    document.fonts.ready
      .then(() => {
        if (!cancelled) setFontsReady(true);
      })
      .catch(() => {
        /* fonts API unavailable — fallback font already drawn */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Size the canvas: capped width (max-w-md wrapper), fixed aspect, dpr.
  useEffect(() => {
    if (mode !== "record") return;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const apply = () => {
      const cssW = wrap.clientWidth;
      if (cssW === 0) return;
      const cssH = Math.round(cssW / TRACE_CANVAS_ASPECT);
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      sizeRef.current = { w: cssW, h: cssH, dpr };
      setCanvasSize({ w: cssW, h: cssH });
    };

    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [mode]);

  // Redraw when the scene inputs change. Skipped mid-gesture — pointer
  // handlers own the canvas while drawing.
  useEffect(() => {
    if (mode !== "record" || isDrawingRef.current) return;
    redraw();
  }, [redraw, mode, canvasSize, fontsReady]);

  const cancelPreview = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  /* ---------------------------------------------------------------- */
  /* Pointer tracing (one stroke per lift; strokes accumulate)         */
  /* ---------------------------------------------------------------- */

  const pointFromEvent = (
    e: ReactPointerEvent<HTMLCanvasElement>,
  ): PixelPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    cancelPreview();
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    pointsRef.current = [pointFromEvent(e)];
    // Draw the already-committed strokes plus this new in-progress one.
    drawScene([...strokesToPx(strokes), pointsRef.current]);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    pointsRef.current.push(pointFromEvent(e));
    drawScene([...strokesToPx(strokes), pointsRef.current]);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    pointsRef.current.push(pointFromEvent(e));
    const { w, h } = sizeRef.current;
    const raw = normalizePath(pointsRef.current, w, h);
    const normalized = simplifyNormalizedPath(raw);
    pointsRef.current = [];
    if (normalized.length >= 2 && !isTap(raw)) {
      // Append this stroke; the redraw effect repaints all committed strokes.
      setStrokes((prev) => [...prev, normalized]);
    } else if (raw.length > 0) {
      // A tap is a dot (the pulli ், the dots of ஃ): store it as a
      // two-point stroke on one spot. Learners tap it the same way.
      const dot = raw[0];
      setStrokes((prev) => [...prev, [dot, [dot[0], dot[1]]]]);
    } else {
      redraw();
    }
  };

  const handlePointerCancel = () => {
    isDrawingRef.current = false;
    pointsRef.current = [];
    redraw();
  };

  const handleUndoStroke = () => {
    cancelPreview();
    pointsRef.current = [];
    isDrawingRef.current = false;
    setStrokes((prev) => prev.slice(0, -1));
  };

  const handleClearAll = () => {
    cancelPreview();
    pointsRef.current = [];
    isDrawingRef.current = false;
    setStrokes([]);
  };

  /* ---------------------------------------------------------------- */
  /* Preview / copy / test                                             */
  /* ---------------------------------------------------------------- */

  const handlePreview = () => {
    if (!hasRecording) return;
    cancelPreview();
    const strokePx = strokesToPx(strokes);
    const totalPts = strokePx.reduce((n, s) => n + s.length, 0);
    if (totalPts < 2) return;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / PREVIEW_DURATION_MS);
      let remaining = Math.max(1, Math.ceil(totalPts * t));
      const revealed: PixelPoint[][] = [];
      for (const s of strokePx) {
        if (remaining <= 0) break;
        const take = Math.min(s.length, remaining);
        revealed.push(s.slice(0, take));
        remaining -= take;
      }
      drawScene(revealed);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const handleCopy = async () => {
    if (!hasRecording) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(strokes));
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can fail on http / without permission — the readonly
      // textarea below is the manual fallback.
    }
  };

  const handleTest = () => {
    if (!hasRecording) return;
    cancelPreview();
    setTestOutcome(null);
    setTestKey((k) => k + 1);
    setMode("test");
  };

  /* ---------------- Today's tasks: what is left, worked out live ---------------- */
  const traced = new Set((traceStatus ?? []).filter((l) => l.hasTrace).map((l) => l.id));
  const glyphOf = (id: string) => lessons.find((l) => l.id === id)?.glyph ?? id;
  type Todo = { key: string; title: string; hint: string; ids: string[] };
  const todos: Todo[] = [];
  if (traceStatus) {
    // a) Base letters still untraced (should be none).
    const base = lessons.filter((l) => l.order < 1000 && !traced.has(l.id)).map((l) => l.id);
    if (base.length) todos.push({ key: "base", title: "Trace these letters in full", hint: "Base letters still missing a trace.", ids: base });
    // b) Grantha letters on their own (needed before Grantha + signs).
    const grantha = lessons.filter((l) => l.id.endsWith("_grantha") && !traced.has(l.id)).map((l) => l.id);
    if (grantha.length) todos.push({ key: "grantha", title: "Trace the Grantha letters in full", hint: "Do these before the Grantha + sign rows.", ids: grantha });
    // c) One sign drawing per row (fast way).
    const groups = new Map<string, string[]>();
    for (const [id, info] of Object.entries(compose)) {
      if (!groups.has(info.group)) groups.set(info.group, []);
      groups.get(info.group)!.push(id);
    }
    Array.from(groups.entries()).forEach(([group, ids]) => {
      const missing = ids.filter((id) => !traced.has(id));
      if (missing.length === 0) return;
      const ready = missing.find((id) => compose[id].baseTrace.length > 0);
      const first = compose[ready ?? missing[0]];
      if (group.startsWith("granthasigns") && grantha.length) return; // wait for b)
      const mark = first.glyph.slice(first.baseGlyph.length) || first.glyph;
      todos.push({
        key: `row-${group}`,
        title: `Draw the sign ${mark} once (${missing.length} letters)`,
        hint: `Tap the letter, then 1. Fill in, draw only ${mark}, then 3. Copy to all & save.`,
        ids: [ready ?? missing[0]],
      });
    });
    // d) Letters that change shape (u, uu) and the numbers: by hand.
    const hand = lessons
      .filter((l) => (/_(u|uu|numbers)$/.test(l.id) || /1[01]_granthasigns$/.test(l.id)) && !traced.has(l.id))
      .map((l) => l.id);
    if (hand.length) todos.push({ key: "hand", title: `Trace these in full (${hand.length})`, hint: "ு/ூ change the letter's shape, so each is drawn by hand. Then the numbers.", ids: hand });
  }

  /* ௌ needs no drawing: ெ (already traced in its row) + ள (a letter). */
  const [auBusy, setAuBusy] = useState(false);
  const [auMessage, setAuMessage] = useState<string | null>(null);
  const eSource = compose["ka_e"];
  const eLesson = lessons.find((l) => l.id === "ka_e");
  const llaLesson = lessons.find((l) => l.id === "lla");
  const canBuildAu =
    !!eSource && !!eLesson && eLesson.trace_path.length > eSource.baseTrace.length && !!llaLesson && llaLesson.trace_path.length > 0;
  const handleBuildAu = async () => {
    if (!eSource || !eLesson || !llaLesson) return;
    if (!authorPassword) {
      setAuMessage("Enter the author password first (bottom of the page).");
      return;
    }
    const eSign = eLesson.trace_path.slice(eSource.baseTrace.length);
    const traces: Record<string, NormalizedPoint[][]> = {};
    for (const [id, info] of Object.entries(compose)) {
      if (info.group !== "au" || info.baseTrace.length === 0) continue;
      traces[id] = composeAu(info, eSource, eSign, llaLesson.trace_path, COMPOSE_W, COMPOSE_H, measure);
    }
    setAuBusy(true);
    setAuMessage(null);
    try {
      const res = await fetch("/api/save-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: authorPassword, sign: "au", traces }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `Save failed (${res.status})`);
      const saved = Object.keys(traces);
      setTraceStatus((prev) =>
        prev ? prev.map((l) => (saved.includes(l.id) ? { ...l, hasTrace: true, points: 1 } : l)) : prev,
      );
      setAuMessage(`Built and saved ${saved.length} letters. Open one (e.g. கௌ) and tap Preview to check.`);
    } catch (err) {
      setAuMessage(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setAuBusy(false);
    }
  };

  /* Optional: the vowels again, with strokes split the way a hand writes. */
  const RETRACE_KEY = "tamilearn_retraced_vowels";
  const [retraced, setRetraced] = useState<string[]>([]);
  useEffect(() => {
    try {
      setRetraced(JSON.parse(window.localStorage.getItem(RETRACE_KEY) ?? "[]"));
    } catch {
      /* private mode */
    }
  }, []);
  const markRetraced = (id: string) => {
    setRetraced((prev) => {
      const next = prev.includes(id) ? prev : [...prev, id];
      try {
        window.localStorage.setItem(RETRACE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };
  const VOWELS = ["a", "aa", "i", "ii", "u", "uu", "e", "ee", "ai", "o", "oo", "au", "aytham"];
  const vowelsLeft = VOWELS.filter((v) => lessons.some((l) => l.id === v) && !retraced.includes(v));

  /* Rebuild every built row from the latest base letters (after re-tracing). */
  const [rebuildBusy, setRebuildBusy] = useState(false);
  const [rebuildMessage, setRebuildMessage] = useState<string | null>(null);
  const handleRebuild = async () => {
    if (!authorPassword) {
      setRebuildMessage("Enter the author password first (bottom of the page).");
      return;
    }
    const byFile: Record<string, Record<string, NormalizedPoint[][]>> = {};
    const lla = lessons.find((l) => l.id === "lla");
    for (const [id, info] of Object.entries(compose)) {
      if (info.baseTrace.length === 0) continue;
      let trace: NormalizedPoint[][] | null = null;
      const src = signSources[info.group];
      if (src && compose[src.from]) {
        trace = composeFor(src.strokes, compose[src.from], info, COMPOSE_W, COMPOSE_H, measure);
      } else if (info.group === "au" && signSources["e"] && compose[signSources["e"].from] && lla) {
        trace = composeAu(info, compose[signSources["e"].from], signSources["e"].strokes, lla.trace_path, COMPOSE_W, COMPOSE_H, measure);
      }
      if (!trace) continue;
      (byFile[info.file] ??= {})[id] = trace;
    }
    setRebuildBusy(true);
    setRebuildMessage(null);
    let total = 0;
    try {
      for (const [file, traces] of Object.entries(byFile)) {
        const res = await fetch("/api/save-batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: authorPassword, sign: file, traces }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(`${file}: ${data.error ?? res.status}`);
        total += Object.keys(traces).length;
        setRebuildMessage(`Rebuilt ${total} letters so far…`);
      }
      setRebuildMessage(`Rebuilt ${total} letters from your latest base letters. Live in about a minute.`);
    } catch (err) {
      setRebuildMessage(`Stopped after ${total}: ${err instanceof Error ? err.message : "error"}`);
    } finally {
      setRebuildBusy(false);
    }
  };

  const openTodo = (id: string) => {
    handleSelectLesson(id);
    window.setTimeout(() => wrapRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };

  const handleSelectLesson = (id: string) => {
    cancelPreview();
    pointsRef.current = [];
    isDrawingRef.current = false;
    setSelectedId(id);
    setStrokes([]);
    // A take belongs to one letter: never let it be saved onto another.
    // (Not revoked: savedAudio may still preview it.)
    recordingRef.current = null;
    setRecording(null);
    setAudioSaveState("idle");
    setAudioSaveMessage(null);
    setTestOutcome(null);
    setMode("record");
  };

  /* ---------------------------------------------------------------- */
  /* Reference audio                                                   */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    setRecordingSupported(isRecordingSupported());
  }, []);

  /* ---------------------------------------------------------------- */
  /* Auto-sync: status board + one-tap save                            */
  /* ---------------------------------------------------------------- */

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/trace-status", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? `Status request failed (${res.status})`);
      }
      setTraceStatus(Array.isArray(data.lessons) ? data.lessons : []);
      setStatusError(null);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : "Could not load trace status.",
      );
    }
  }, []);

  // On mount: restore the author password and load the live status board.
  useEffect(() => {
    try {
      const stored = window.sessionStorage.getItem(PASSWORD_STORAGE_KEY);
      if (stored) setAuthorPassword(stored);
    } catch {
      // sessionStorage may be unavailable; the author can re-enter it.
    }
    void refreshStatus();
  }, [refreshStatus]);

  // A freshly recorded/cleared path or a lesson switch clears stale save UI.
  useEffect(() => {
    setSaveState("idle");
    setSaveMessage(null);
  }, [strokes, selectedId]);

  const persistPassword = (pw: string) => {
    setAuthorPassword(pw);
    setChangingPassword(false);
    try {
      window.sessionStorage.setItem(PASSWORD_STORAGE_KEY, pw);
    } catch {
      // Non-fatal: the password still works for this session in memory.
    }
  };

  /* ---------------- Compose: base letter + the sign drawn once ---------------- */
  const composeInfo = selectedLesson ? compose[selectedLesson.id] : undefined;
  const [composeMessage, setComposeMessage] = useState<string | null>(null);
  const [composeBusy, setComposeBusy] = useState(false);
  const measure = useCallback(
    (text: string, size: number): number => {
      const ctx = document.createElement("canvas").getContext("2d");
      if (!ctx) return 0;
      ctx.font = `700 ${size}px ${fontFamily}`;
      return ctx.measureText(text).width;
    },
    [fontFamily],
  );
  const COMPOSE_W = 390;
  const COMPOSE_H = 390 / TRACE_CANVAS_ASPECT;

  const handleFillBase = () => {
    if (!composeInfo) return;
    if (composeInfo.baseTrace.length === 0) {
      setComposeMessage(`Trace ${composeInfo.baseGlyph} on its own first.`);
      return;
    }
    cancelPreview();
    setStrokes(baseInCompound(composeInfo, COMPOSE_W, COMPOSE_H, measure));
    setComposeMessage(`${composeInfo.baseGlyph} is filled in. Now draw only the sign (tap for a dot).`);
  };

  const rowIds = composeInfo
    ? Object.keys(compose).filter((id) => compose[id].group === composeInfo.group)
    : [];

  const handleCopyRow = async () => {
    if (!composeInfo || !selectedLesson) return;
    if (!authorPassword) {
      setComposeMessage("Enter the author password first (below).");
      return;
    }
    const baseCount = composeInfo.baseTrace.length;
    const signStrokes = strokes.slice(baseCount);
    if (baseCount === 0 || signStrokes.length === 0) {
      setComposeMessage("Tap 1 first, then draw the sign, then copy.");
      return;
    }
    const traces: Record<string, NormalizedPoint[][]> = {};
    const skipped: string[] = [];
    for (const id of rowIds) {
      const target = compose[id];
      if (target.baseTrace.length === 0) {
        skipped.push(target.baseGlyph);
        continue;
      }
      traces[id] = composeFor(signStrokes, composeInfo, target, COMPOSE_W, COMPOSE_H, measure);
    }
    setComposeBusy(true);
    setComposeMessage(null);
    try {
      const res = await fetch("/api/save-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: authorPassword,
          sign: composeInfo.file,
          traces,
          signStrokes: { group: composeInfo.group, from: selectedLesson.id, strokes: signStrokes },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `Save failed (${res.status})`);
      const saved = Object.keys(traces);
      setTraceStatus((prev) =>
        prev ? prev.map((l) => (saved.includes(l.id) ? { ...l, hasTrace: true, points: 1 } : l)) : prev,
      );
      setComposeMessage(
        `Saved ${saved.length} letters in one go. Check a few with Preview.` +
          (skipped.length ? ` Skipped (trace the base first): ${skipped.join(" ")}` : ""),
      );
    } catch (err) {
      setComposeMessage(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setComposeBusy(false);
    }
  };

  const handleSaveToGitHub = useCallback(async () => {
    if (!hasRecording || !selectedLesson) return;
    if (!authorPassword) {
      setSaveMessage("Enter the author password first.");
      return;
    }
    setSaveState("saving");
    setSaveMessage(null);
    try {
      const res = await fetch("/api/save-trace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedLesson.id,
          trace_path: strokes,
          password: authorPassword,
        }),
      });
      if (res.status === 401) {
        setSaveState("error");
        setSaveMessage("Wrong author password. Enter it again.");
        setAuthorPassword("");
        try {
          window.sessionStorage.removeItem(PASSWORD_STORAGE_KEY);
        } catch {
          // ignore
        }
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? `Save failed (${res.status})`);
      }
      setSaveState("saved");
      markRetraced(selectedLesson.id);
      setSaveMessage(
        `Saved ✓ ${data.points ?? recordedPointCount} points. Live in ~1 min after redeploy.`,
      );
      // Optimistic badge flip for the letter we just saved.
      setTraceStatus((prev) =>
        prev
          ? prev.map((l) =>
              l.id === selectedLesson.id
                ? { ...l, hasTrace: true, points: recordedPointCount }
                : l,
            )
          : prev,
      );
    } catch (err) {
      // Never lose a trace: fall back to the clipboard on any network/save error.
      setSaveState("error");
      let copiedOk = false;
      try {
        await navigator.clipboard.writeText(JSON.stringify(strokes));
        copiedOk = true;
      } catch {
        // clipboard may be blocked; the JSON textarea below is the last resort
      }
      const base = err instanceof Error ? err.message : "Save failed.";
      setSaveMessage(
        copiedOk
          ? `${base} JSON copied to clipboard as a fallback.`
          : `${base} Copy the JSON below manually.`,
      );
    }
  }, [strokes, hasRecording, recordedPointCount, selectedLesson, authorPassword]);

  const handleSaveAudio = async () => {
    const recorded = recordingRef.current;
    if (!recorded || !selectedLesson) return;
    if (!authorPassword) {
      setAudioSaveState("error");
      setAudioSaveMessage("Enter the author password first.");
      return;
    }
    setAudioSaveState("saving");
    setAudioSaveMessage(null);
    try {
      const buf = new Uint8Array(await recorded.blob.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i += 0x8000) {
        bin += String.fromCharCode.apply(
          null,
          Array.from(buf.subarray(i, i + 0x8000)),
        );
      }
      const res = await fetch("/api/save-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedLesson.id,
          password: authorPassword,
          mimeType: recorded.mimeType,
          data: btoa(bin),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `Save failed (${res.status})`);
      setSavedAudio((prev) => ({ ...prev, [selectedLesson.id]: recorded.url }));
      setAudioSaveState("saved");
      setAudioSaveMessage("Saved ✓ Your voice is live in ~1 min.");
    } catch (err) {
      setAudioSaveState("error");
      setAudioSaveMessage(
        `${err instanceof Error ? err.message : "Save failed."} You can still use Download recording.`,
      );
    }
  };

  const handleStartAudio = async () => {
    setAudioError(null);
    try {
      const handle = await startRecording();
      audioHandleRef.current = handle;
      setIsRecordingAudio(true);
    } catch (err) {
      setAudioError(
        err instanceof Error
          ? err.message
          : "Could not start recording. Check microphone permission.",
      );
    }
  };

  const handleStopAudio = async () => {
    const handle = audioHandleRef.current;
    if (!handle) return;
    audioHandleRef.current = null;
    setIsRecordingAudio(false);
    try {
      const recorded = await handle.stop();
      playbackRef.current?.pause();
      playbackRef.current = null;
      if (recordingRef.current) URL.revokeObjectURL(recordingRef.current.url);
      recordingRef.current = recorded;
      setRecording(recorded);
    } catch (err) {
      setAudioError(
        err instanceof Error ? err.message : "Recording failed. Try again.",
      );
    }
  };

  const handlePlayRecording = () => {
    const recorded = recordingRef.current;
    if (!recorded) return;
    playbackRef.current?.pause();
    const audio = new Audio(recorded.url);
    playbackRef.current = audio;
    void audio.play().catch(() => {
      setAudioError("Playback failed. Try the download link instead.");
    });
  };

  /* ---------------------------------------------------------------- */
  /* Unmount cleanup                                                   */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      audioHandleRef.current?.cancel();
      playbackRef.current?.pause();
      if (recordingRef.current) URL.revokeObjectURL(recordingRef.current.url);
    };
  }, []);

  /* ---------------------------------------------------------------- */
  /* Render                                                            */
  /* ---------------------------------------------------------------- */

  if (!selectedLesson) {
    return (
      <Card>
        <p className="font-ui text-forest">
          No lessons found in /content/lessons/. Add a lesson JSON file first.
        </p>
      </Card>
    );
  }

  const existingPointCount = countStrokePoints(selectedLesson.trace_path);
  const existingStrokeCount = selectedLesson.trace_path.length;

  if (mode === "test" && hasRecording) {
    const testLesson: Lesson = { ...selectedLesson, trace_path: strokes };
    return (
      <div className="space-y-4">
        <Card>
          <p className="font-ui text-sm font-bold text-forest">
            Testing recorded path for{" "}
            <span className="font-tamil">{selectedLesson.glyph}</span> (
            {selectedLesson.id}): {recordedPointCount} points in{" "}
            {strokes.length} stroke{strokes.length === 1 ? "" : "s"}
          </p>
        </Card>
        {testOutcome === null ? (
          <TraceTask
            key={testKey}
            lesson={testLesson}
            onPass={() => setTestOutcome("passed")}
            onFail={() => setTestOutcome("failed")}
            isRedeeming={false}
          />
        ) : (
          <Card className="animate-pop-in">
            <p
              className={`text-center font-ui text-3xl font-bold ${
                testOutcome === "passed" ? "text-forest" : "text-serpent-deep"
              }`}
            >
              {testOutcome === "passed" ? "PASSED ✓" : "FAILED ✗"}
            </p>
            <div className="mt-5 space-y-3">
              <Button
                fullWidth
                onClick={() => {
                  setTestOutcome(null);
                  setTestKey((k) => k + 1);
                }}
              >
                Test again
              </Button>
              <Button
                fullWidth
                variant="secondary"
                onClick={() => setMode("record")}
              >
                Back to recording
              </Button>
            </div>
          </Card>
        )}
        {testOutcome === null && (
          <Button fullWidth variant="ghost" onClick={() => setMode("record")}>
            Back to recording
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Hidden probe: resolves the next/font Tamil family for ctx.font. */}
      <span
        ref={fontProbeRef}
        aria-hidden="true"
        className="font-tamil"
        style={{ position: "absolute", visibility: "hidden" }}
      >
        {selectedLesson.glyph}
      </span>

      <section className="rounded-blob border-2 border-forest bg-cream-soft p-4 shadow-leaf" aria-label="Today's tasks">
        <h2 className="font-ui text-lg font-extrabold text-forest">📋 Today&apos;s tasks</h2>
        {!traceStatus ? (
          <p className="mt-1 font-ui text-sm text-forest-soft">Checking what is left…</p>
        ) : todos.length === 0 ? (
          <p className="mt-1 font-ui text-sm font-bold text-forest">All tracing is done. 🎉 Next: listen to the sounds in the Recording Studio and redo any that are wrong.</p>
        ) : (
          <ol className="mt-2 space-y-3">
            {todos.map((t, i) => (
              <li key={t.key} className="rounded-2xl bg-cream p-3">
                <p className="font-ui text-sm font-extrabold text-forest">
                  {i + 1}. {t.title}
                </p>
                <p className="font-ui text-xs text-forest-soft">{t.hint}</p>
                {t.key === "row-au" && canBuildAu && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => void handleBuildAu()}
                      disabled={auBusy}
                      className="min-h-[44px] rounded-blob bg-serpent px-4 font-ui text-sm font-extrabold text-forest-deep shadow-node disabled:opacity-40"
                    >
                      {auBusy ? "Building..." : "✨ No drawing needed: build all from ெ + ள"}
                    </button>
                    {auMessage && <p className="mt-1 font-ui text-xs font-bold text-forest-deep">{auMessage}</p>}
                  </div>
                )}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {t.ids.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => openTodo(id)}
                      className={`min-h-[40px] min-w-[44px] rounded-xl border-2 px-2 font-tamil text-xl font-bold text-forest ${
                        selectedLesson?.id === id ? "border-forest bg-serpent-soft" : "border-sage-300 bg-cream-soft"
                      }`}
                    >
                      {glyphOf(id)}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        )}
        {vowelsLeft.length > 0 && (
          <div className="mt-3 rounded-2xl bg-cream p-3">
            <p className="font-ui text-sm font-extrabold text-forest">
              ✍️ Re-trace the vowels with split strokes ({vowelsLeft.length} left)
            </p>
            <p className="font-ui text-xs text-forest-soft">
              Lift your finger where a hand naturally lifts. Each one ticks off here when you save it.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {vowelsLeft.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => openTodo(id)}
                  className={`min-h-[40px] min-w-[44px] rounded-xl border-2 px-2 font-tamil text-xl font-bold text-forest ${
                    selectedLesson?.id === id ? "border-forest bg-serpent-soft" : "border-sage-300 bg-cream-soft"
                  }`}
                >
                  {glyphOf(id)}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="mt-3 rounded-2xl bg-cream p-3">
          <p className="font-ui text-sm font-extrabold text-forest">🔁 After re-tracing a consonant or Grantha letter</p>
          <p className="font-ui text-xs text-forest-soft">
            Rebuild all compound letters from your latest base letters (one tap; vowels don&apos;t need this).
          </p>
          <button
            type="button"
            onClick={() => void handleRebuild()}
            disabled={rebuildBusy}
            className="mt-2 min-h-[44px] rounded-blob bg-sage-100 px-4 font-ui text-sm font-extrabold text-forest disabled:opacity-40"
          >
            {rebuildBusy ? "Rebuilding..." : "Rebuild compound letters"}
          </button>
          {rebuildMessage && <p className="mt-1 font-ui text-xs font-bold text-forest-deep">{rebuildMessage}</p>}
        </div>
        <p className="mt-3 font-ui text-xs text-forest-soft">
          Ticks itself off as you save. Sounds: the AI fills them in automatically; afterwards listen in the Recording Studio and redo only the wrong ones.
        </p>
      </section>

      <Card>
        <p className="font-ui text-sm text-forest">
          Trace the letter the way a learner should write it. Lift your finger
          to end a stroke; touch again to start the next one. Letters like ஐ
          and ஔ need several strokes. Record on a phone if you can: this canvas
          has the same geometry learners see.
        </p>
      </Card>

      {/* Live status board — truth from GitHub, not the deployed bundle. */}
      <section aria-label="Trace status">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-ui text-lg font-bold text-forest">Letters</h2>
          <button
            type="button"
            onClick={() => void refreshStatus()}
            className="min-h-[44px] px-2 font-ui text-sm font-bold text-forest underline underline-offset-4"
          >
            Refresh
          </button>
        </div>
        {statusError && (
          <Card className="mb-2">
            <p className="font-ui text-sm text-serpent-deep">
              Status unavailable: {statusError} You can still trace and use
              Copy JSON.
            </p>
          </Card>
        )}
        {traceStatus === null && !statusError && (
          <p className="font-ui text-sm text-forest-soft">Loading status…</p>
        )}
        {traceStatus && (
          <>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {traceStatus.map((l) => {
                const active = l.id === selectedLesson.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => handleSelectLesson(l.id)}
                    aria-label={`${l.id}, ${l.hasTrace ? `traced, ${l.points} points` : "pending"}`}
                    className={`flex min-h-[64px] flex-col items-center justify-center rounded-2xl border-2 p-1 transition-colors ${
                      active ? "border-forest" : "border-sage-200"
                    } ${l.hasTrace ? "bg-sage-100" : "bg-cream-soft"}`}
                  >
                    <span className="font-tamil text-2xl leading-none text-forest">
                      {l.glyph}
                    </span>
                    <span
                      className={`mt-1 font-ui text-[10px] font-bold ${
                        l.hasTrace ? "text-forest" : "text-sage-500"
                      }`}
                    >
                      {l.hasTrace ? "✓ traced" : "pending"}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 font-ui text-xs text-forest-soft">
              <span className="font-bold text-forest">✓ traced</span> has a
              saved path ·{" "}
              <span className="font-bold text-sage-500">pending</span> needs one
            </p>
          </>
        )}
      </section>

      {/* Lesson picker */}
      <section>
        <label
          htmlFor="author-lesson-select"
          className="mb-1 block font-ui text-sm font-bold text-forest"
        >
          Lesson
        </label>
        <select
          id="author-lesson-select"
          value={selectedLesson.id}
          onChange={(e) => handleSelectLesson(e.target.value)}
          className="min-h-[48px] w-full rounded-blob border-2 border-sage-300 bg-cream-soft px-4 font-tamil text-lg text-forest"
        >
          {lessons.map((lesson) => (
            <option key={lesson.id} value={lesson.id}>
              {lesson.glyph} · {lesson.id}
            </option>
          ))}
        </select>
        <p className="mt-1 font-ui text-xs text-forest-soft">
          {existingPointCount > 0
            ? `${existingPointCount} points in ${existingStrokeCount} stroke${existingStrokeCount === 1 ? "" : "s"} recorded`
            : "no trace path yet"}
        </p>
      </section>

      {/* Recording canvas */}
      <section ref={wrapRef} className="w-full max-w-md">
        <canvas
          ref={canvasRef}
          className="touch-none-strict w-full rounded-blob border-2 border-sage-300 shadow-leaf"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="font-ui text-sm text-forest">
            {hasRecording
              ? `${recordedPointCount} points · ${strokes.length} stroke${strokes.length === 1 ? "" : "s"}`
              : "No stroke recorded yet. Draw on the canvas."}
          </p>
          <div className="flex shrink-0 gap-2">
            <Button
              variant="secondary"
              onClick={handleUndoStroke}
              disabled={!hasRecording}
            >
              Undo stroke
            </Button>
            <Button
              variant="secondary"
              onClick={handleClearAll}
              disabled={!hasRecording}
            >
              Clear all
            </Button>
          </div>
        </div>
      </section>

      {composeInfo && (
        <section className="rounded-blob border-2 border-serpent bg-serpent-soft p-4">
          <h2 className="font-ui text-base font-extrabold text-forest-deep">
            Fast way: draw the sign once for the whole row
          </h2>
          <ol className="mt-1 list-decimal pl-5 font-ui text-sm text-forest">
            <li>Fill in <span className="font-tamil">{composeInfo.baseGlyph}</span> from its own trace.</li>
            <li>Draw only the sign on the canvas (tap once for a dot).</li>
            <li>Copy it to all {rowIds.length} letters of this row and save.</li>
          </ol>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={handleFillBase}>
              1. Fill in {composeInfo.baseGlyph}
            </Button>
            <Button onClick={() => void handleCopyRow()} disabled={composeBusy}>
              {composeBusy ? "Saving..." : `3. Copy to all ${rowIds.length} & save`}
            </Button>
          </div>
          {composeMessage && (
            <p className="mt-2 font-ui text-sm font-bold text-forest-deep" role="status">
              {composeMessage}
            </p>
          )}
        </section>
      )}

      {/* Actions */}
      <section className="space-y-3">
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            onClick={handlePreview}
            disabled={!hasRecording}
            className="flex-1"
          >
            Preview
          </Button>
          <Button
            variant="secondary"
            onClick={() => void handleCopy()}
            disabled={!hasRecording}
            className="flex-1"
          >
            {copied ? "Copied!" : "Copy JSON"}
          </Button>
          <Button onClick={handleTest} disabled={!hasRecording} className="flex-1">
            Test it
          </Button>
        </div>

        {/* One-tap save straight to GitHub (server-side, password-gated). */}
        <div className="space-y-2">
          {authorPassword && !changingPassword ? (
            <>
              <Button
                fullWidth
                onClick={() => void handleSaveToGitHub()}
                disabled={!hasRecording || saveState === "saving"}
              >
                {saveState === "saving"
                  ? "Saving…"
                  : saveState === "saved"
                    ? "Saved ✓"
                    : "Save to GitHub"}
              </Button>
              <button
                type="button"
                onClick={() => {
                  setChangingPassword(true);
                  setPasswordInput("");
                }}
                className="min-h-[44px] font-ui text-xs text-forest-soft underline underline-offset-4"
              >
                Change author password
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (passwordInput) persistPassword(passwordInput);
              }}
              className="space-y-2"
            >
              <label
                htmlFor="author-password"
                className="block font-ui text-sm font-bold text-forest"
              >
                Author password (needed to save)
              </label>
              <input
                id="author-password"
                type="password"
                autoComplete="current-password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="min-h-[48px] w-full rounded-blob border-2 border-sage-300 bg-cream-soft px-4 font-ui text-base text-forest"
              />
              <Button
                type="submit"
                fullWidth
                variant="secondary"
                disabled={!passwordInput}
              >
                Save password for this session
              </Button>
            </form>
          )}
          {saveMessage && (
            <p
              className={`font-ui text-sm ${
                saveState === "error" ? "text-serpent-deep" : "text-forest"
              }`}
            >
              {saveMessage}
            </p>
          )}
        </div>
        {hasRecording && (
          <div>
            <label
              htmlFor="author-json-out"
              className="mb-1 block font-ui text-xs font-bold text-forest"
            >
              trace_path JSON (manual copy fallback)
            </label>
            <textarea
              id="author-json-out"
              readOnly
              rows={4}
              value={JSON.stringify(strokes)}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-xl border-2 border-sage-300 bg-cream-soft p-2 font-mono text-xs text-forest"
            />
          </div>
        )}
      </section>

      {/* Reference audio recorder */}
      <section>
        <h2 className="mb-2 font-ui text-lg font-bold text-forest">
          Reference audio
        </h2>
        {recordingSupported === false ? (
          <Card>
            <p className="font-ui text-sm text-forest">
              Audio recording is not supported in this browser. Try Chrome on
              Android or Safari on iOS, or record with any voice-memo app and
              drop the file into /public/audio/ yourself.
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            <Card>
              <p className="font-ui text-sm text-forest-soft">Say clearly, once:</p>
              <p className="mt-1 font-ui text-2xl font-bold text-forest">
                <span className="font-tamil">{selectedLesson.glyph}</span>{" "}
                <span className="text-serpent-deep">
                  “{selectedLesson.phonetic.replace(/!+$/, "")}”
                </span>
              </p>
              <p className="mt-1 font-ui text-xs text-forest-soft">
                Start recording, wait a moment, say it, wait a moment, stop.
              </p>
              <p className="mt-3 font-ui text-sm text-forest-soft">
                Sound learners hear now:
              </p>
              <audio
                key={savedAudio[selectedLesson.id] ?? selectedLesson.audio ?? ""}
                controls
                preload="none"
                src={savedAudio[selectedLesson.id] ?? selectedLesson.audio ?? undefined}
                className="mt-1 w-full"
              />
            </Card>
            {isRecordingAudio ? (
              <Button fullWidth onClick={() => void handleStopAudio()}>
                <span className="inline-block h-3 w-3 animate-shimmer rounded-full bg-forest-deep" />
                Stop recording
              </Button>
            ) : (
              <Button
                fullWidth
                variant="secondary"
                onClick={() => void handleStartAudio()}
                disabled={recordingSupported === null}
              >
                {recording ? "Record again" : "Start recording"}
              </Button>
            )}
            {audioError && (
              <p className="font-ui text-sm text-serpent-deep">{audioError}</p>
            )}
            {recording && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="secondary"
                    onClick={handlePlayRecording}
                    className="flex-1"
                  >
                    Play
                  </Button>
                  <a
                    href={recording.url}
                    download={`${selectedLesson.id}.${extensionForMime(recording.mimeType)}`}
                    className="inline-flex min-h-[52px] flex-1 items-center justify-center rounded-blob bg-serpent px-6 py-3 font-ui text-lg font-bold text-forest-deep shadow-node active:translate-y-1 active:shadow-none"
                  >
                    Download recording
                  </a>
                </div>
                <Button
                  fullWidth
                  onClick={() => void handleSaveAudio()}
                  disabled={audioSaveState === "saving"}
                >
                  {audioSaveState === "saving" ? "Saving…" : "Save audio"}
                </Button>
                {audioSaveMessage && (
                  <p
                    className={`font-ui text-sm ${audioSaveState === "error" ? "text-serpent-deep" : "text-forest"}`}
                  >
                    {audioSaveMessage}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
