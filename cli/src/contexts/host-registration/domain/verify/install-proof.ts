import type { InstalledVersionMismatch } from "../../contract/host-registration.error.js";
import { refOnHostName } from "../record/host-ref.js";

/** A plugin a catalog declares, and the version a host must list once it installed it. */
export interface ExpectedPlugin {
  readonly name: string;
  readonly version: string;
}

/** A ref the host lists, at the version it holds. */
export interface InstalledPlugin {
  readonly ref: string;
  readonly version: string;
}

/** Whether the host installed every plugin at the version the catalog declares, else which refs it
 * listed at another version and which it did not list at all. */
export type InstallProof =
  | { readonly kind: "verified"; readonly installed: readonly InstalledPlugin[] }
  | {
      readonly kind: "unproven";
      readonly missing: readonly string[];
      readonly mismatched: readonly InstalledVersionMismatch[];
    };

/** Compares what a catalog declares for `marketplace` with what its host listed, by ref. */
export function proveInstall(
  marketplace: string,
  expected: readonly ExpectedPlugin[],
  listed: ReadonlyMap<string, string>
): InstallProof {
  const wanted = expected.map((plugin) => ({
    ref: refOnHostName(plugin.name, marketplace),
    version: plugin.version,
  }));
  const missing = wanted.filter(({ ref }) => !listed.has(ref)).map(({ ref }) => ref);
  const mismatched = wanted.flatMap(({ ref, version }) => {
    const found = listed.get(ref);
    return found === undefined || found === version
      ? []
      : [{ ref, expected: version, listed: found }];
  });
  return missing.length === 0 && mismatched.length === 0
    ? { kind: "verified", installed: wanted }
    : { kind: "unproven", missing, mismatched };
}
