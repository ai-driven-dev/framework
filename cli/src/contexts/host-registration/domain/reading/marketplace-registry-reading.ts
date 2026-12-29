/** Claude silently overwrites `installLocation` on re-add (measured); Codex and Copilot refuse. */
export interface HostMarketplaceRegistryReading {
  /** The file consulted, named whatever it answered, so a person can open the same one. */
  readonly location: string;
  /** Absent, never empty, when the registry could not be read: an empty map is a real answer. */
  readonly entries?: ReadonlyMap<string, string>;
  /** The entries the host clones from Git, by name: the URL and the ref it was added at. */
  readonly gitSources?: ReadonlyMap<string, { readonly url: string; readonly ref?: string }>;
  /** `true` when the registry file does not exist, so a purge may treat it as empty. */
  readonly absent?: true;
  /** Present exactly when `entries` and `absent` are both absent. */
  readonly unreadable?: string;
}
