/**
 * Minimal GitHub REST client for the author endpoints. Server-only in
 * practice (imported solely by app/api/** route handlers), but it reads NO
 * environment variables itself — the token and repo coordinates are passed
 * in by the caller, so this file never touches any secret and can't leak it.
 */

export interface GithubConfig {
  token: string;
  owner: string;
  repo: string;
  branch: string;
}

export interface GithubContentEntry {
  name: string;
  path: string;
  type: string;
}

export interface GithubFile {
  sha: string;
  /** Decoded UTF-8 file contents. */
  text: string;
}

const API_ROOT = "https://api.github.com";

function headers(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "serpent-alphabet-author",
  };
}

export class GithubError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "GithubError";
  }
}

async function ghFetch(
  config: GithubConfig,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return fetch(`${API_ROOT}${path}`, {
    ...init,
    headers: { ...headers(config.token), ...(init?.headers ?? {}) },
    cache: "no-store",
  });
}

/** List entries of a directory in the repo at the configured branch. */
export async function listDirectory(
  config: GithubConfig,
  dirPath: string,
): Promise<GithubContentEntry[]> {
  const res = await ghFetch(
    config,
    `/repos/${config.owner}/${config.repo}/contents/${dirPath}?ref=${encodeURIComponent(config.branch)}`,
  );
  if (!res.ok) {
    throw new GithubError(
      `Failed to list ${dirPath}: ${res.status} ${res.statusText}`,
      res.status,
    );
  }
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data)) {
    throw new GithubError(`Expected a directory listing for ${dirPath}`, 500);
  }
  return data as GithubContentEntry[];
}

/** Fetch one file's decoded content + sha. Throws GithubError(404) if absent. */
export async function getFile(
  config: GithubConfig,
  filePath: string,
): Promise<GithubFile> {
  const res = await ghFetch(
    config,
    `/repos/${config.owner}/${config.repo}/contents/${encodeURIComponent(filePath).replace(/%2F/g, "/")}?ref=${encodeURIComponent(config.branch)}`,
  );
  if (!res.ok) {
    throw new GithubError(
      `Failed to read ${filePath}: ${res.status} ${res.statusText}`,
      res.status,
    );
  }
  const data = (await res.json()) as { content?: string; sha?: string; encoding?: string };
  if (typeof data.sha !== "string") {
    throw new GithubError(`Unexpected file response for ${filePath}`, 500);
  }
  // Files over 1 MB come back without content ("encoding": "none"): read the
  // blob by sha instead (works up to 100 MB).
  if (typeof data.content !== "string" || data.encoding === "none" || data.content === "") {
    const blob = await ghFetch(config, `/repos/${config.owner}/${config.repo}/git/blobs/${data.sha}`);
    if (!blob.ok) throw new GithubError(`Failed to read ${filePath}: ${blob.status}`, blob.status);
    const b = (await blob.json()) as { content?: string };
    return { sha: data.sha, text: Buffer.from(b.content ?? "", "base64").toString("utf-8") };
  }
  const text = Buffer.from(data.content, "base64").toString("utf-8");
  return { sha: data.sha, text };
}

/**
 * Create or update a file. Returns the new commit sha. On a 409 (the sha
 * moved underneath us) the caller is expected to re-read and retry.
 */
export async function putFile(
  config: GithubConfig,
  filePath: string,
  text: string,
  sha: string,
  message: string,
): Promise<{ commitSha: string | null }> {
  return putBase64File(
    config,
    filePath,
    Buffer.from(text, "utf-8").toString("base64"),
    sha,
    message,
  );
}

/**
 * Create (sha null) or replace (sha given) a file from base64 content, e.g.
 * a recorded audio clip. Returns the new commit sha.
 */
export async function putBase64File(
  config: GithubConfig,
  filePath: string,
  base64: string,
  sha: string | null,
  message: string,
): Promise<{ commitSha: string | null }> {
  const res = await ghFetch(
    config,
    `/repos/${config.owner}/${config.repo}/contents/${encodeURIComponent(filePath).replace(/%2F/g, "/")}`,
    {
      method: "PUT",
      body: JSON.stringify({
        message,
        content: base64,
        ...(sha ? { sha } : {}),
        branch: config.branch,
      }),
    },
  );
  if (!res.ok) {
    throw new GithubError(
      `Failed to write ${filePath}: ${res.status} ${res.statusText}`,
      res.status,
    );
  }
  const data = (await res.json()) as { commit?: { sha?: string } };
  return { commitSha: data.commit?.sha ?? null };
}

/**
 * Write several files in ONE commit (git data API), so a batch of saves
 * triggers one deploy instead of dozens. Files are base64 (text or binary).
 */
export async function commitFiles(
  config: GithubConfig,
  files: { path: string; base64: string }[],
  message: string,
): Promise<{ commitSha: string }> {
  const repo = `/repos/${config.owner}/${config.repo}`;
  const json = async (res: Response, what: string) => {
    if (!res.ok) throw new GithubError(`${what}: ${res.status} ${res.statusText}`, res.status);
    return res.json() as Promise<Record<string, unknown>>;
  };
  const ref = await json(
    await ghFetch(config, `${repo}/git/ref/heads/${encodeURIComponent(config.branch)}`),
    "Read branch",
  );
  const headSha = (ref.object as { sha: string }).sha;
  const head = await json(await ghFetch(config, `${repo}/git/commits/${headSha}`), "Read commit");
  const baseTree = (head.tree as { sha: string }).sha;
  const tree = [];
  for (const f of files) {
    const blob = await json(
      await ghFetch(config, `${repo}/git/blobs`, {
        method: "POST",
        body: JSON.stringify({ content: f.base64, encoding: "base64" }),
      }),
      "Write blob",
    );
    tree.push({ path: f.path, mode: "100644", type: "blob", sha: blob.sha as string });
  }
  const newTree = await json(
    await ghFetch(config, `${repo}/git/trees`, {
      method: "POST",
      body: JSON.stringify({ base_tree: baseTree, tree }),
    }),
    "Write tree",
  );
  const commit = await json(
    await ghFetch(config, `${repo}/git/commits`, {
      method: "POST",
      body: JSON.stringify({ message, tree: newTree.sha, parents: [headSha] }),
    }),
    "Write commit",
  );
  await json(
    await ghFetch(config, `${repo}/git/refs/heads/${encodeURIComponent(config.branch)}`, {
      method: "PATCH",
      body: JSON.stringify({ sha: commit.sha }),
    }),
    "Move branch",
  );
  return { commitSha: commit.sha as string };
}

/**
 * JSON for lesson and sign files: 2-space indent, but each [x, y] point on
 * one line and rounded to 4 decimals, so trace-heavy files stay small.
 */
export function formatContentJson(data: unknown): string {
  const text = JSON.stringify(
    data,
    (_k, v) => (typeof v === "number" && !Number.isInteger(v) ? Math.round(v * 10000) / 10000 : v),
    2,
  );
  return text.replace(/\[\s+(-?[\d.e+-]+),\s+(-?[\d.e+-]+)\s+\]/g, "[$1, $2]") + "\n";
}
