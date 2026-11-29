import type { NormalizedPoint } from "./types";

/**
 * Build compound-letter traces from the author's own work: the consonant's
 * trace (already drawn) + the sign's strokes drawn ONCE, copied to every
 * consonant. Geometry follows the author canvas exactly: glyph centred,
 * 80% of the height, shrunk to 90% of the width when wide. Pure; tested.
 */

export type ComposeMode = "right" | "left" | "both" | "top" | "pulli";

export interface ComposeInfo {
  /** Sign file id the trace is saved into (e.g. "aa", "granthasigns"). */
  file: string;
  /** Row key: every letter with the same key wears the same sign. */
  group: string;
  mode: ComposeMode;
  glyph: string;
  baseGlyph: string;
  /** The base letter's trace (normalized); empty when not drawn yet. */
  baseTrace: NormalizedPoint[][];
  /** For "both": the left part of the sign (ெ or ே). */
  leftMark?: string;
}

/** Width of `text` at font size `size` (canvas measureText). */
export type Measure = (text: string, size: number) => number;

interface Fit {
  size: number;
  left: number;
  width: number;
}

function fit(glyph: string, w: number, h: number, measure: Measure): Fit {
  let size = h * 0.8;
  let width = measure(glyph, size);
  if (width > w * 0.9) {
    size = (size * (w * 0.9)) / width;
    width = measure(glyph, size);
  }
  return { size, left: w / 2 - width / 2, width };
}

interface Layout {
  fit: Fit;
  consLeft: number;
  consWidth: number;
  anchors: { L: number; R: number; C: number; T: number };
}

function layout(info: ComposeInfo, w: number, h: number, measure: Measure): Layout {
  const c = fit(info.glyph, w, h, measure);
  const consWidth = measure(info.baseGlyph, c.size);
  let consLeft = c.left;
  if (info.mode === "left") consLeft = c.left + c.width - consWidth;
  if (info.mode === "both" && info.leftMark) {
    consLeft = c.left + (measure(info.baseGlyph + info.leftMark, c.size) - consWidth);
  }
  return {
    fit: c,
    consLeft,
    consWidth,
    anchors: { L: c.left, R: c.left + c.width, C: consLeft + consWidth / 2, T: consLeft + consWidth },
  };
}

/** The base letter's trace, moved and scaled to where it sits in the compound. */
export function baseInCompound(info: ComposeInfo, w: number, h: number, measure: Measure): NormalizedPoint[][] {
  const b = fit(info.baseGlyph, w, h, measure);
  const L = layout(info, w, h, measure);
  const k = L.fit.size / b.size;
  return info.baseTrace.map((stroke) =>
    stroke.map(([x, y]) => [
      (L.consLeft + (x * w - b.left) * k) / w,
      (h / 2 + (y * h - h / 2) * k) / h,
    ]),
  );
}

/** Copy sign strokes drawn on `from` onto `to` (same sign, other consonant). */
export function moveSignStrokes(
  strokes: NormalizedPoint[][],
  from: ComposeInfo,
  to: ComposeInfo,
  w: number,
  h: number,
  measure: Measure,
): NormalizedPoint[][] {
  const A = layout(from, w, h, measure);
  const B = layout(to, w, h, measure);
  const k = B.fit.size / A.fit.size;
  return strokes.map((stroke) => {
    const meanX = (stroke.reduce((n, [x]) => n + x, 0) / Math.max(1, stroke.length)) * w;
    const key: keyof Layout["anchors"] =
      from.mode === "right" ? "R"
      : from.mode === "left" ? "L"
      : from.mode === "top" ? "T"
      : from.mode === "pulli" ? "C"
      : meanX < A.anchors.C ? "L" : "R";
    return stroke.map(([x, y]) => [
      (B.anchors[key] + (x * w - A.anchors[key]) * k) / w,
      (h / 2 + (y * h - h / 2) * k) / h,
    ]);
  });
}

/** A full trace for `to`: its base letter + the sign copied from `from`. */
export function composeFor(
  signStrokes: NormalizedPoint[][],
  from: ComposeInfo,
  to: ComposeInfo,
  w: number,
  h: number,
  measure: Measure,
): NormalizedPoint[][] {
  return [...baseInCompound(to, w, h, measure), ...moveSignStrokes(signStrokes, from, to, w, h, measure)];
}

/**
 * ௌ = the front curl ெ + a ள-shaped tail. Both are already traced (the ெ
 * row and the letter ள), so build கௌ … னௌ from them without new drawing.
 */
export function composeAu(
  target: ComposeInfo,
  eSource: ComposeInfo,
  eSignStrokes: NormalizedPoint[][],
  llaTrace: NormalizedPoint[][],
  w: number,
  h: number,
  measure: Measure,
): NormalizedPoint[][] {
  const T = layout(target, w, h, measure);
  const front = moveSignStrokes(eSignStrokes, eSource, target, w, h, measure);
  const lla = fit("ள", w, h, measure);
  const k = T.fit.size / lla.size;
  const tailWidth =
    measure(target.baseGlyph + "ௌ", T.fit.size) - measure(target.baseGlyph + "ெ", T.fit.size);
  const tailLeft = T.anchors.R - tailWidth;
  const tail = llaTrace.map((stroke) =>
    stroke.map(([x, y]) => [
      (tailLeft + (x * w - lla.left) * k) / w,
      (h / 2 + (y * h - h / 2) * k) / h,
    ] as NormalizedPoint),
  );
  return [...front, ...baseInCompound(target, w, h, measure), ...tail];
}
