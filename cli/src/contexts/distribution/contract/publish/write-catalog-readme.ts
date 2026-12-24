import type { CatalogFormat } from "../../../../shared/domain/plugin/catalog-format.js";
import type { CatalogVariant } from "../marketplace.js";

export interface WriteCatalogReadmeRequest {
  /** The id of the tool: it names the branch and tag family of its catalog. */
  readonly tool: string;
  readonly variant?: CatalogVariant;
  readonly version: string;
  /** The built catalog of the tool, and its catalog file as the tool's profile gives it. */
  readonly catalogDir: string;
  readonly catalogFile: string;
  readonly catalogFormat: CatalogFormat;
  /** The manifest inside each plugin directory: a plugin the catalog does not describe is described there. */
  readonly pluginManifestFile: string;
  /** The command that adds the catalog at a ref, spelled as the tool's host reads it. */
  addCommand(ref: string): readonly string[];
  /** The model each agent runs on, for a model variant only. */
  readonly agentModels?: readonly { readonly agents: readonly string[]; readonly model: string }[];
}
