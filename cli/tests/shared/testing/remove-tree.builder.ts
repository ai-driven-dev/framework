/**
 * The one way a test removes a folder. On Windows a file a test just closed, or a hook or child
 * process still holds, refuses removal for a moment (EBUSY, EPERM), and a folder still being
 * written refuses it everywhere (ENOTEMPTY); Node retries both when asked.
 */
import { rmSync } from "node:fs";
import { rm } from "node:fs/promises";

const LOCK_TOLERANT = { recursive: true, force: true, maxRetries: 20, retryDelay: 100 } as const;

/** Removes `path` and everything under it, absent or not. */
export function removeTree(path: string): Promise<void> {
  return rm(path, LOCK_TOLERANT);
}

/** `removeTree`, for a synchronous caller. */
export function removeTreeSync(path: string): void {
  rmSync(path, LOCK_TOLERANT);
}
