/** `consent-closed`: the clone's live key names a closed interval, so it opted in once; `no-consent`: it never did. */
export type NotStoredReason =
  | "outside-repo"
  | "never-seen-alive"
  | "no-consent"
  | "consent-closed"
  | "unreadable-consent"
  | "no-cwd"
  | "undated";

/** Only of a clone that consents: one that never opted in, or work after `off`, leaves nothing here. */
export type LeftOutReason = "undated" | "unrecognised" | "requestless";
