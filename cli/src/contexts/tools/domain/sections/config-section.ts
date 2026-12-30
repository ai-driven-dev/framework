import { InstallationFile } from "../../../../shared/domain/installation-file.js";
import { keepsPersonsValues, type MergeStrategy } from "../../../../shared/domain/merge.js";
import type { ConfigAsset } from "../../../../shared/domain/reading/config-asset.js";
import type { ConfigFilePlace } from "../../contract/tool-profile.js";
import { presentUpToFirstTier } from "../formats/mcp/present-up-to-first-tier.js";
import { chooseOutputPath, type McpOutputPathCandidates } from "./mcp-section.js";

type SectionContent =
  | { staticContent: string; staticContentAssetFile?: never }
  | { staticContentAssetFile: string; staticContent?: never };

type ConfigSectionParams = SectionContent & {
  outputPath: string;
  /** Where a project already keeps the file, when it may live under another name. */
  outputPathCandidates?: McpOutputPathCandidates;
  mergeStrategy: MergeStrategy;
  requiresTool?: string;
};

export class ConfigSection {
  readonly #params: ConfigSectionParams;

  constructor(params: ConfigSectionParams) {
    this.#params = params;
  }

  appliesWith(installed: (toolId: string) => boolean): boolean {
    const required = this.#params.requiresTool;
    return required === undefined || installed(required);
  }

  /** Whether this section's content applies only because `toolId` is installed. */
  requires(toolId: string): boolean {
    return this.#params.requiresTool === toolId;
  }

  resolveStaticContent(loadAsset?: (fileName: string) => ConfigAsset): string | null {
    const params = this.#params;
    if (params.staticContent !== undefined) return params.staticContent;
    if (loadAsset === undefined) return null;
    const asset = loadAsset(params.staticContentAssetFile);
    return typeof asset === "string" ? asset : JSON.stringify(asset, null, 2);
  }

  fileOf(content: string, place: ConfigFilePlace = {}): InstallationFile {
    return InstallationFile.placed(content, place, this.#params);
  }

  /** Whether this section writes the file at `destination`, under any name it may take. */
  writes(destination: string): boolean {
    const candidates = this.#params.outputPathCandidates;
    return (
      this.#params.outputPath === destination ||
      (candidates?.tiers.some((tier) => tier.includes(destination)) ?? false)
    );
  }

  async resolveOutputPath(exists: (relativePath: string) => Promise<boolean>): Promise<string> {
    const candidates = this.#params.outputPathCandidates;
    if (candidates === undefined) return this.#params.outputPath;
    const present = await presentUpToFirstTier(candidates.tiers, exists);
    return chooseOutputPath(candidates, (path) => present.has(path));
  }

  outputPath(): string {
    return this.#params.outputPath;
  }

  /** Whether a value the person set in the file wins over the shipped one. */
  keepsPersonsValues(): boolean {
    return keepsPersonsValues(this.#params.mergeStrategy);
  }
}

/** A settings file the person edits too: what aidd ships merges into theirs, never replaces it. */
export function coOwnedSettings(
  outputPath: string,
  assetFile: string,
  outputPathCandidates?: McpOutputPathCandidates
): ConfigSection {
  return new ConfigSection({
    outputPath,
    outputPathCandidates,
    mergeStrategy: "user-prime",
    staticContentAssetFile: assetFile,
  });
}
