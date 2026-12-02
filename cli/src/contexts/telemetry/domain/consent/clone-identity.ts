import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";
import { isCount, isFilledText } from "../read-back.js";

/** Limits: `birthtimeMs` is `0` where the platform keeps none, and where `statx` is refused libuv sets it to the change time, so the identity moves with each entry added and the clone stops being measured; where `birthtimeMs` is `0` a clone taking the inode and path of a deleted one is taken for it; `ino` `0` is no identity and nothing is stored. */
export interface CloneIdentity {
  /** The real path of the git common dir. */
  readonly path: string;
  readonly dev: string;
  readonly ino: string;
  /** Milliseconds since the epoch; `0` when the platform has none. */
  readonly birthtimeMs: number;
}

/** The facts of `fs.stat(path, { bigint: true })` an identity is made of. */
export interface StatFacts {
  readonly dev: bigint;
  readonly ino: bigint;
  readonly birthtimeMs: bigint;
}

/** The identity of the directory at `path`, `unidentified` when the platform gives it none. */
export function identityFromStat(path: string, stat: StatFacts): CloneIdentity | "unidentified" {
  if (stat.ino === 0n) return "unidentified";
  return {
    path,
    dev: String(stat.dev),
    ino: String(stat.ino),
    birthtimeMs: Math.max(0, Number(stat.birthtimeMs)),
  };
}

/** A clone as a map key: two identities have one key exactly when they are the same clone. */
export function cloneKey(clone: CloneIdentity): string {
  return `${clone.dev}:${clone.ino}:${clone.birthtimeMs}:${clone.path}`;
}

/** Whether two looks found the same clone: every part of the identity is the same. */
export function sameClone(a: CloneIdentity, b: CloneIdentity): boolean {
  return cloneKey(a) === cloneKey(b);
}

export function parseCloneIdentity(value: unknown): CloneIdentity | null {
  const object = asPlainObject(value);
  if (object === null) return null;
  const { path, dev, ino, birthtimeMs } = object;
  if (
    !isFilledText(path) ||
    !isFilledText(dev) ||
    !isFilledText(ino) ||
    ino === "0" ||
    !isCount(birthtimeMs)
  ) {
    return null;
  }
  return { path, dev, ino, birthtimeMs };
}
