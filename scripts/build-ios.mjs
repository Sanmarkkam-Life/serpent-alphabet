// Builds the static files for the iPhone app (folder `out/`).
// The author tools (app/author, app/api) need a server and are only for the
// team, so they are moved aside during this build and always put back.
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";

const aside = join(".ios-build-aside");
const moves = ["app/api", "app/author"].filter((p) => existsSync(p));
mkdirSync(aside, { recursive: true });
for (const p of moves) renameSync(p, join(aside, p.replace("/", "__")));
try {
  execSync("npx next build", {
    stdio: "inherit",
    env: { ...process.env, STATIC_EXPORT: "1", NEXT_PUBLIC_NATIVE_APP: "1" },
  });
} finally {
  for (const p of moves) renameSync(join(aside, p.replace("/", "__")), p);
}
