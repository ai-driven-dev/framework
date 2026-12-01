/* A catalog a host installs from over Git: a repository holding two releases, served over smart
 * HTTP on 127.0.0.1, so a recording can add it pinned to the first while the second is the
 * branch's tip. Needs `git` on PATH. POSIX only, like the recorder that calls it. */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const GIT_CATALOG_RELEASES = ["1.0.0", "2.0.0"];
const SERVER = fileURLToPath(new URL("./git-http-server.mjs", import.meta.url));
const SERVER_START_TIMEOUT_MS = 10000;
const POLL_MS = 50;

/** `git`, run in a home of its own and with no system configuration, so nothing of the machine's
 * decides what a commit or a tag is. */
function git(cwd, args) {
  const run = spawnSync("git", ["-c", "commit.gpgsign=false", ...args], {
    cwd,
    encoding: "utf-8",
    env: {
      PATH: process.env.PATH ?? "",
      HOME: cwd,
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_AUTHOR_NAME: "aidd",
      GIT_AUTHOR_EMAIL: "aidd@example.test",
      GIT_COMMITTER_NAME: "aidd",
      GIT_COMMITTER_EMAIL: "aidd@example.test",
    },
  });
  if (run.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${run.stderr}`);
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** The port the server wrote once it listened. */
function waitForPort(portFile) {
  for (let waited = 0; waited < SERVER_START_TIMEOUT_MS; waited += POLL_MS) {
    if (existsSync(portFile)) return Number.parseInt(readFileSync(portFile, "utf-8"), 10);
    sleep(POLL_MS);
  }
  throw new Error("the git catalog server did not start");
}

/** Commits each release of `GIT_CATALOG_RELEASES` as a tag `v<version>`, `writeRelease(dir,
 * version)` writing the catalog for it, and serves a bare copy under `work`. Returns the
 * catalog's URL and what stops the server. */
export function serveGitCatalog({ work, writeRelease }) {
  const source = join(work, "catalog-source");
  const served = join(work, "catalog-served");
  mkdirSync(source, { recursive: true });
  mkdirSync(served, { recursive: true });
  git(source, ["init", "-q", "-b", "main"]);
  for (const version of GIT_CATALOG_RELEASES) {
    writeRelease(source, version);
    git(source, ["add", "-A"]);
    git(source, ["commit", "-q", "-m", `release ${version}`]);
    git(source, ["tag", `v${version}`]);
  }
  git(served, ["clone", "-q", "--bare", source, "catalog.git"]);
  const portFile = join(work, "catalog-port");
  const server = spawn(process.execPath, [SERVER, served, portFile], { stdio: "ignore" });
  try {
    return {
      url: `http://127.0.0.1:${waitForPort(portFile)}/catalog.git`,
      stop: () => server.kill(),
    };
  } catch (error) {
    server.kill();
    throw error;
  }
}
