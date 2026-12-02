/** `claude plugin marketplace add <dir>` names the registration from the source's `marketplace.json` and silently overwrites `installLocation` on a re-add from another directory; Codex and Copilot refuse re-adds, so only Claude's reading exists. */
export interface HostMarketplaceRegistryReading {
  /** The file consulted, named whatever it answered, so a person can open the same one. */
  readonly location: string;
  /** Absent, never empty, when the registry could not be read: an empty map is a real answer. */
  readonly entries?: ReadonlyMap<string, string>;
  /** `true` when the registry file does not exist, so a purge may treat it as empty; never set with `unreadable`. */
  readonly absent?: true;
  /** Present exactly when `entries` and `absent` are both absent. */
  readonly unreadable?: string;
}
