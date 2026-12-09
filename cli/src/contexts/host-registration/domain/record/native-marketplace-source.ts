import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";

/** Source currently selected by the host for a named native plugin marketplace. */
export type NativeMarketplaceSource =
  | { readonly kind: "registry"; readonly source: string }
  | {
      readonly kind: "effective-list";
      readonly root: string;
      readonly sourceType: string;
      readonly source: string;
    }
  /** A catalog the host clones from its URL, `source`, at the ref it was added at, when it says. */
  | { readonly kind: "git"; readonly source: string; readonly ref?: string };

export function sameNativeMarketplaceSource(
  recorded: NativeMarketplaceSource,
  current: NativeMarketplaceSource
): boolean {
  return JSON.stringify(identityOf(recorded)) === JSON.stringify(identityOf(current));
}

/** A registry source is its source alone; an effective list adds its root and kind, a Git
 * catalog its ref. */
function identityOf(source: NativeMarketplaceSource): readonly string[] {
  switch (source.kind) {
    case "registry":
      return [source.kind, source.source];
    case "effective-list":
      return [source.kind, source.source, source.root, source.sourceType];
    case "git":
      return [source.kind, source.source, source.ref ?? ""];
  }
}

/** `alias` is aidd's local name, `hostName` the catalog's declared one every host call uses. */
export type NativeMarketplaceRegistration = {
  readonly alias: string;
  readonly hostName: string;
  /** Missing on legacy records: never infer current host ownership from the name alone. */
  readonly provenance?: NativeMarketplaceSource;
};

/** One registration as the host reads it, `undefined` when the entry is not one. */
export function readMarketplaceRegistration(
  entry: unknown
): NativeMarketplaceRegistration | undefined {
  const data = asPlainObject(entry);
  if (data === null || typeof data.alias !== "string" || typeof data.hostName !== "string") {
    return undefined;
  }
  return {
    alias: data.alias,
    hostName: data.hostName,
    ...(validProvenance(data.provenance) ? { provenance: { ...data.provenance } } : {}),
  };
}

function validProvenance(value: unknown): value is NativeMarketplaceSource {
  const data = asPlainObject(value);
  if (data === null) return false;
  if (typeof data.source !== "string" || data.source === "") return false;
  if (data.kind === "registry") return true;
  if (data.kind === "git") return data.ref === undefined || typeof data.ref === "string";
  return (
    data.kind === "effective-list" &&
    typeof data.root === "string" &&
    data.root !== "" &&
    typeof data.sourceType === "string" &&
    data.sourceType !== ""
  );
}
