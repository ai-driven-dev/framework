import { join } from "node:path";

/** The part of a tool the catalog's location is read from. */
export type CatalogProbing =
  | { readonly kind: "ide" }
  | {
      readonly kind: "ai";
      distributionPaths(kind: "marketplace"): readonly string[];
    };

/** Lets a caller whose read came back `undefined` report which file it found nothing readable at. */
export function marketplaceCatalogProbePath(tool: CatalogProbing, dir: string): string | undefined {
  if (tool.kind !== "ai") return undefined;
  const catalogRelative = tool.distributionPaths("marketplace")[0];
  return catalogRelative === undefined ? undefined : join(dir, catalogRelative);
}
