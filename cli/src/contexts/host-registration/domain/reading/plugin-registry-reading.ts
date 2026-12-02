import type { Scope } from "../../../../shared/domain/scope.js";

/** A host loads a plugin only once its user-global registry lists it, whatever the project says. */
/** `undefined` for a host with no per-entry scope (Codex, Copilot). */
export interface HostPluginRegistryEntry {
  readonly enabled: boolean;
  readonly scope?: Scope;
}

export interface HostPluginRegistryReading {
  /** The file consulted, named whatever it answered, so a person can open the same one. */
  readonly location: string;
  /** Absent when the file is missing or unreadable; only `absent: true` proves no registry. */
  readonly refs?: ReadonlyMap<string, HostPluginRegistryEntry>;
  readonly absent?: true;
  /** Why an existing registry could not be read or understood. Never set with `absent`. */
  readonly unreadable?: string;
}
