/** `consent-closed`: the live key names a closed interval; `no-consent`: it never opted in. */
export type NotStoredReason =
  | "outside-repo"
  | "never-seen-alive"
  | "no-consent"
  | "consent-closed"
  | "unreadable-consent"
  | "no-cwd"
  | "undated";

/** Only of a consenting clone: one that never opted in, or work after `off`, leaves nothing. */
export type LeftOutReason = "undated" | "unrecognised" | "requestless";
