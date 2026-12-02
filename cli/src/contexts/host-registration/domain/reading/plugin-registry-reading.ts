import type { Scope } from "../../../../shared/domain/scope.js";

/** A host loads a plugin only once its own user-global registry lists it, whatever the project declares; a host with no implementation is absent from the map, never assumed to agree. */
/** `undefined` for a host with no per-entry scope (Codex, Copilot); read before a registration is undone since a real `claude` refuses a mismatched-scope uninstall. */
export interface HostPluginRegistryEntry {
  readonly enabled: boolean;
  readonly scope?: Scope;
}

export interface HostPluginRegistryReading {
  /** The file consulted, named whatever it answered, so a person can open the same one. */
  readonly location: string;
  /** Absent when the file is missing or unreadable; only `absent: true` proves no registry exists. */
  readonly refs?: ReadonlyMap<string, HostPluginRegistryEntry>;
  readonly absent?: true;
  /** Why an existing registry could not be read or understood. Never set with `absent`. */
  readonly unreadable?: string;
}
