import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";
import { isCount, isFilledText } from "../read-back.js";

/** A clone is told by more than its path (reused by a new clone) or inode (reused by the FS). */
/** `fs.stat` seen on macOS and Linux (Docker); Windows read from libuv, never run. */
/** Limit: where `birthtimeMs` is `0`, a deleted clone's inode and path reused is taken for it. */
export interface CloneIdentity {
  /** The real path of the git common dir. */
  readonly path: string;
  readonly dev: string;
  readonly ino: string;
  /** `0` if none; where `statx` is refused it is the change time, so it moves per entry added. */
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
