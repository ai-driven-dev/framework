import type { FileHash } from "../../../shared/domain/file-hash.js";

export type DriftVerdict = "ok" | "missing" | "modified";

/** The recorded side is the raw string: a manifest never validated it at load, so a malformed one reads as modified instead of throwing. */
export function driftOf(recordedDigest: string, onDisk: FileHash | null): DriftVerdict {
  if (onDisk === null) return "missing";
  return recordedDigest === onDisk.value ? "ok" : "modified";
}

/** Through the recorded keys only: a key the user added is theirs. */
export function driftOfKeys(
  recorded: Readonly<Record<string, FileHash>>,
  onDisk: Readonly<Record<string, FileHash>> | null
): DriftVerdict {
  if (onDisk === null) return "missing";
  const keysOk = Object.entries(recorded).every(
    ([key, hash]) => driftOf(hash.value, onDisk[key] ?? null) === "ok"
  );
  return keysOk ? "ok" : "modified";
}
