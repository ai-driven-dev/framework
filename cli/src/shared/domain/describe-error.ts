/** Hints are named so presentation words them: the layers below name no command. */
export type MessageHint =
  | "full-removal"
  | "purge-user-scope"
  | "update-cli"
  | "sync-after-path"
  | "sync-after-build"
  | "rerun-setup-global";

export interface HintedMessage {
  readonly text: string;
  readonly hint?: MessageHint;
}

/** A filesystem error's `code` says what happened; `.message` only repeats the path. */
export function describeError(error: unknown): string {
  if (error instanceof Error && "code" in error && typeof error.code === "string") {
    return error.code;
  }
  return errorMessage(error);
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** The reason a JSON file is refused when the parser rejects it. */
export function invalidJsonReason(error: unknown): string {
  return `not valid JSON (${errorMessage(error)})`;
}
