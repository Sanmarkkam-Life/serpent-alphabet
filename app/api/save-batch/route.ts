import { NextResponse } from "next/server";
import { commitFiles, getFile, GithubError, formatContentJson } from "@/lib/github";
import { validateTracePath } from "@/lib/traceValidation";
import { COMPOUND_ID_RE } from "@/lib/signs";
import { safeEqual } from "../_auth";
import { resolveGithubConfig } from "../_github-config";

/**
 * POST /api/save-batch
 * Body: { password, sign, traces?: { [id]: trace_path }, audios?: [{ id, mimeType, data }] }
 * Saves many traces and/or recordings of ONE sign file in a single commit,
 * so a row of 18 letters means one deploy, not 36.
 */

export const dynamic = "force-dynamic";

const EXT_FOR_MIME: Record<string, string> = {
  "audio/wav": "wav",
  "audio/webm": "webm",
  "audio/mp4": "m4a",
  "audio/ogg": "ogg",
};
const MAX_ITEMS = 80;
const MAX_CLIP_BYTES = 2 * 1024 * 1024;

function json(body: unknown, status: number) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const config = resolveGithubConfig();
  if (!config) return json({ error: "Server is missing GITHUB_TOKEN." }, 500);
  const authorPassword = process.env.AUTHOR_PASSWORD;
  if (!authorPassword) return json({ error: "Server is missing AUTHOR_PASSWORD." }, 500);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }
  if (typeof body.password !== "string" || !safeEqual(body.password, authorPassword)) {
    return json({ error: "Wrong author password." }, 401);
  }
  const sign = typeof body.sign === "string" && /^[a-z]+$/.test(body.sign) ? body.sign : null;
  if (!sign) return json({ error: "Invalid sign." }, 400);

  const idOk = (id: unknown): id is string =>
    typeof id === "string" && id.length <= 40 && COMPOUND_ID_RE.exec(id)?.[2] === sign;

  const traces: Record<string, unknown> = {};
  const rawTraces = (body.traces ?? {}) as Record<string, unknown>;
  for (const [id, path] of Object.entries(rawTraces)) {
    if (!idOk(id)) return json({ error: `Invalid id ${id}.` }, 400);
    const v = validateTracePath(path);
    if (!v.ok) return json({ error: `${id}: ${v.reason}` }, 400);
    traces[id] = v.path;
  }
  // The sign strokes a row was built from, kept so rows can be rebuilt
  // after a base letter is traced again.
  let signStrokes: { group: string; from: string; strokes: unknown } | null = null;
  const rawSign = body.signStrokes as Record<string, unknown> | undefined;
  if (rawSign && typeof rawSign.group === "string" && idOk(rawSign.from)) {
    const v = validateTracePath(rawSign.strokes);
    if (v.ok) signStrokes = { group: rawSign.group.slice(0, 40), from: rawSign.from, strokes: v.path };
  }
  const audios = Array.isArray(body.audios) ? body.audios : [];
  if (Object.keys(traces).length + audios.length === 0) return json({ error: "Nothing to save." }, 400);
  if (Object.keys(traces).length + audios.length > MAX_ITEMS) return json({ error: "Too many items." }, 400);

  const files: { path: string; base64: string }[] = [];
  const audioUrls: Record<string, string> = {};
  const stamp = Date.now().toString(36);
  for (const a of audios as Record<string, unknown>[]) {
    if (!idOk(a.id)) return json({ error: "Invalid audio id." }, 400);
    const mime = typeof a.mimeType === "string" ? a.mimeType.split(";")[0].trim() : "";
    const ext = EXT_FOR_MIME[mime];
    if (!ext) return json({ error: "Unsupported audio format." }, 400);
    if (typeof a.data !== "string" || !/^[A-Za-z0-9+/]+=*$/.test(a.data)) {
      return json({ error: "Audio data is invalid." }, 400);
    }
    const bytes = Math.floor((a.data.length * 3) / 4);
    if (bytes < 1000 || bytes > MAX_CLIP_BYTES) return json({ error: `${a.id}: bad length.` }, 400);
    files.push({ path: `public/audio/signs/${a.id}.${ext}`, base64: a.data });
    audioUrls[a.id] = `/audio/signs/${a.id}.${ext}?v=${stamp}`;
  }

  // Another save (or the Drive sync) can land between our read and our
  // commit; then the branch move is refused. Re-read and try again.
  const audioFiles = [...files];
  let lastErr: unknown = null;
  for (let attempt = 1; attempt <= 4; attempt++) {
  try {
    files.length = 0;
    files.push(...audioFiles);
    const signPath = `content/signs/${sign}.json`;
    const file = await getFile(config, signPath);
    const data = JSON.parse(file.text) as Record<string, unknown>;
    if (Object.keys(traces).length > 0) {
      data.traces = { ...((data.traces as Record<string, unknown>) ?? {}), ...traces };
    }
    if (signStrokes) {
      data.sign_strokes = {
        ...((data.sign_strokes as Record<string, unknown>) ?? {}),
        [signStrokes.group]: { from: signStrokes.from, strokes: signStrokes.strokes },
      };
    }
    if (Object.keys(audioUrls).length > 0) {
      const map =
        typeof data.audio === "object" && data.audio !== null
          ? (data.audio as Record<string, string>)
          : {};
      data.audio = { ...map, ...audioUrls };
    }
    files.push({
      path: signPath,
      base64: Buffer.from(formatContentJson(data), "utf-8").toString("base64"),
    });
    const parts = [
      Object.keys(traces).length ? `${Object.keys(traces).length} traces` : "",
      audios.length ? `${audios.length} recordings` : "",
    ].filter(Boolean);
    const { commitSha } = await commitFiles(config, files, `chore(author): ${parts.join(" and ")} for ${sign}`);
    return json({ ok: true, commit: commitSha, audio: audioUrls, traces: Object.keys(traces) }, 200);
  } catch (err) {
    lastErr = err;
    const retryable = err instanceof GithubError && [409, 422, 500, 502, 503].includes(err.status);
    if (!retryable || attempt === 4) break;
    await new Promise((r) => setTimeout(r, 800 * attempt));
  }
  }
  const status = lastErr instanceof GithubError ? lastErr.status : 500;
  const detail = lastErr instanceof Error ? ` (${lastErr.message})` : "";
  return json({ error: `Could not save. Tap Save again.${detail}` }, status);
}
