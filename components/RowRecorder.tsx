"use client";

import { useEffect, useRef, useState } from "react";
import { startRecording, type RecordingHandle } from "@/lib/audio";
import { CLIP_SAMPLE_RATE, cleanClip, encodeWav, resample, splitTake, toMono } from "@/lib/clip";

/**
 * Record a whole row in ONE take: read the letters in order with a short
 * pause between them; the take is split into one clip per letter, you
 * listen, and everything saves in a single commit.
 */

export interface Row {
  key: string;
  title: string;
  file: string;
  letters: { id: string; glyph: string; translit: string; hasAudio: boolean }[];
}

const PASSWORD_STORAGE_KEY = "serpent_author_password";

type State =
  | { kind: "idle" }
  | { kind: "recording" }
  | { kind: "working" }
  | { kind: "ready"; clips: { id: string; wav: Uint8Array; url: string }[] }
  | { kind: "saving"; clips: { id: string; wav: Uint8Array; url: string }[] }
  | { kind: "saved"; count: number }
  | { kind: "error"; message: string; clips?: { id: string; wav: Uint8Array; url: string }[] };

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 0x8000)));
  }
  return btoa(bin);
}

export default function RowRecorder({ rows }: { rows: Row[] }) {
  const [rowKey, setRowKey] = useState(rows[0]?.key ?? "");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [password, setPassword] = useState("");
  // Show the box until a password is stored, not just while it is empty
  // (it used to vanish after the first typed letter).
  const [askPassword, setAskPassword] = useState(true);
  const handleRef = useRef<RecordingHandle | null>(null);
  const row = rows.find((r) => r.key === rowKey) ?? rows[0];

  useEffect(() => {
    try {
      const stored = window.sessionStorage.getItem(PASSWORD_STORAGE_KEY) ?? "";
      setPassword(stored);
      setAskPassword(stored === "");
    } catch {
      /* private mode */
    }
  }, []);

  if (!row) return null;
  const done = row.letters.filter((l) => l.hasAudio).length;

  const start = async () => {
    try {
      handleRef.current = await startRecording();
      setState({ kind: "recording" });
    } catch {
      setState({ kind: "error", message: "The microphone did not start. Allow it and try again." });
    }
  };

  const stop = async () => {
    const handle = handleRef.current;
    handleRef.current = null;
    if (!handle) return;
    setState({ kind: "working" });
    const ctx = new (window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    try {
      const rec = await handle.stop();
      const decoded = await ctx.decodeAudioData(await rec.blob.arrayBuffer());
      const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) => decoded.getChannelData(i));
      const mono = resample(toMono(channels), decoded.sampleRate, CLIP_SAMPLE_RATE);
      const ranges = splitTake(mono, CLIP_SAMPLE_RATE, row.letters.length);
      if (!ranges) {
        setState({
          kind: "error",
          message: `I heard fewer than ${row.letters.length} sounds. Leave a clear pause (about half a second) after each letter and try again. (In Brave, use Chrome for this page.)`,
        });
        return;
      }
      const clips = ranges.map(([a, b], i) => {
        const clip = cleanClip(mono.slice(a, b), CLIP_SAMPLE_RATE);
        const wav = encodeWav(clip.samples, clip.sampleRate);
        const url = URL.createObjectURL(new Blob([wav.buffer as ArrayBuffer], { type: "audio/wav" }));
        return { id: row.letters[i].id, wav, url };
      });
      setState({ kind: "ready", clips });
    } catch {
      setState({ kind: "error", message: "Could not read the take. Try again (Chrome works best)." });
    } finally {
      void ctx.close();
    }
  };

  const save = async () => {
    if (state.kind !== "ready" && !(state.kind === "error" && state.clips)) return;
    if (!password) {
      setState({ ...state });
      alert("Enter the author password first.");
      return;
    }
    const clips = state.clips!;
    setState({ kind: "saving", clips });
    try {
      const res = await fetch("/api/save-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password,
          sign: row.file,
          audios: clips.map((c) => ({ id: c.id, mimeType: "audio/wav", data: toBase64(c.wav) })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `Save failed (${res.status})`);
      try {
        window.sessionStorage.setItem(PASSWORD_STORAGE_KEY, password);
        setAskPassword(false);
      } catch {
        /* ignore */
      }
      setState({ kind: "saved", count: clips.length });
    } catch (err) {
      // Keep the take: the author can tap Save again without re-recording.
      setState({ kind: "error", message: err instanceof Error ? err.message : "Could not save.", clips });
    }
  };

  const play = (url: string) => void new Audio(url).play().catch(() => undefined);
  const clips =
    state.kind === "ready" || state.kind === "saving" ? state.clips : state.kind === "error" ? state.clips ?? null : null;

  return (
    <div className="flex flex-col gap-4">
      <label className="font-ui text-sm font-bold text-forest">
        Row
        <select
          value={row.key}
          onChange={(e) => {
            setRowKey(e.target.value);
            setState({ kind: "idle" });
          }}
          className="mt-1 block w-full rounded-xl border-2 border-sage-300 bg-cream p-2 font-ui text-base"
        >
          {rows.map((r) => (
            <option key={r.key} value={r.key}>
              {r.title} ({r.letters.filter((l) => l.hasAudio).length}/{r.letters.length} recorded)
            </option>
          ))}
        </select>
      </label>

      <section className="rounded-blob bg-cream-soft p-4 shadow-leaf">
        <p className="font-ui text-sm text-forest-soft">
          Read these {row.letters.length} in order, with a pause of about one second after each ({done} already recorded):
        </p>
        <ol className="mt-2 grid grid-cols-3 gap-2">
          {row.letters.map((l, i) => (
            <li key={l.id} className="flex flex-col items-center rounded-xl bg-cream py-1">
              <span className="font-tamil text-3xl font-bold text-forest">{l.glyph}</span>
              <span className="font-ui text-xs text-forest-soft">
                {i + 1}. {l.translit}
              </span>
              {clips && clips[i] && (
                <button type="button" onClick={() => play(clips[i].url)} className="font-ui text-xs font-bold text-wisdom-deep">
                  ▶ listen
                </button>
              )}
            </li>
          ))}
        </ol>
      </section>

      <div className="flex flex-wrap gap-2">
        {state.kind !== "recording" ? (
          <button type="button" onClick={() => void start()} disabled={state.kind === "working" || state.kind === "saving"} className="min-h-[52px] flex-1 rounded-blob bg-serpent font-ui text-lg font-bold text-forest-deep disabled:opacity-40">
            🎙 Record the row
          </button>
        ) : (
          <button type="button" onClick={() => void stop()} className="min-h-[52px] flex-1 animate-pulse rounded-blob bg-red-500 font-ui text-lg font-bold text-white">
            ⏹ Stop
          </button>
        )}
        {clips && (
          <button type="button" onClick={() => void save()} disabled={state.kind === "saving"} className="min-h-[52px] flex-1 rounded-blob bg-forest font-ui text-lg font-bold text-cream disabled:opacity-40">
            {state.kind === "saving" ? "Saving…" : `Save all ${clips.length}`}
          </button>
        )}
      </div>

      {askPassword && (
        <input
          type="password"
          placeholder="Author password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-xl border-2 border-sage-300 bg-cream p-2 font-ui"
        />
      )}

      <p className="font-ui text-sm font-bold text-forest" role="status">
        {state.kind === "recording" && "Recording… read the row, then tap Stop."}
        {state.kind === "working" && "Splitting the take…"}
        {state.kind === "ready" && "Listen to a few. If one is wrong, record the row again. Then Save all."}
        {state.kind === "saved" && `Saved ✓ ${state.count} sounds in one go. Live in about a minute. Pick the next row.`}
        {state.kind === "error" && state.message}
      </p>
    </div>
  );
}
