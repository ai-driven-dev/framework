import { createHash } from "node:crypto";

const SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;
/** `[user@]host:path`. A one-letter host is a Windows drive, not a host. */
const SCP_LIKE = /^(?:[^@/\s]+@)?([^:/\s]{2,}):(?!\/\/)(.+)/;

/** An scp-like host is the text before the colon; otherwise `URL` folds only the case of special schemes. */
export interface RemoteAddress {
  readonly host: string;
  readonly path: string;
}

export function addressOf(url: string): RemoteAddress | null {
  const text = url.trim();
  if (SCHEME.test(text)) {
    let parsed: URL;
    // biome-ignore lint/plugin: a remote that is no URL has no address to read
    try {
      parsed = new URL(text);
    } catch {
      return null;
    }
    return parsed.hostname === "" ? null : { host: parsed.hostname, path: parsed.pathname };
  }
  const match = SCP_LIKE.exec(text);
  return match === null ? null : { host: match[1], path: match[2] };
}

/** `owner/repo`, leading slashes, `.git` and trailing slashes dropped; `null` with no owner. */
export function ownerAndRepo(path: string): string | null {
  const cleaned = path.replace(/^\/+/, "").replace(/(?:\.git)?\/*$/, "");
  return cleaned.includes("/") ? cleaned : null;
}

export function hashOf(address: string): string {
  return createHash("sha256").update(address).digest("hex");
}

const SAME_HOST: Readonly<Record<string, string>> = { "ssh.github.com": "github.com" };
/** Any other host keeps the case written: two spellings may give two ids, never one id two repositories. */
const CASELESS_PATH = new Set(["github.com"]);

/** A local path, a `file://` url or anything with no owner and repo names no hosted repository. */
export function normaliseRemote(url: string): string | null {
  const address = addressOf(url);
  if (address === null) return null;
  const folded = address.host.toLowerCase();
  const host = SAME_HOST[folded] ?? folded;
  const path = ownerAndRepo(CASELESS_PATH.has(host) ? address.path.toLowerCase() : address.path);
  return path === null ? null : `${host}/${path}`;
}

export interface RepositoryFacts {
  /** `origin`'s url, as git prints it. */
  readonly remote: string | null;
  /** The root commit, the lowest sha when there are several. */
  readonly rootCommit: string | null;
}

/** The url itself is never kept. */
export function repositoryIdOf(facts: RepositoryFacts): string | null {
  const hosted = facts.remote === null ? null : normaliseRemote(facts.remote);
  return hosted === null ? facts.rootCommit : hashOf(hosted);
}
