import { InstallationFile } from "../../../../../shared/domain/installation-file.js";
import type { AssetProvider } from "../../../../../shared/ports/asset-provider.js";
import type { FileReader } from "../../../../../shared/ports/file-reader.js";
import type { ToolCatalog } from "../../../../tools/contract/tool-catalog.js";
import type { InstallRuntimeConfigRequest } from "./install-runtime-config.use-case.js";
import type { TrackedConfigFiles } from "./tracked-config-files.use-case.js";

/** What reading a tool's config assets and the project they land in needs. */
export interface ConfigFilesDeps {
  readonly trackedConfigFiles: TrackedConfigFiles;
  readonly fs: FileReader;
  readonly assets: AssetProvider;
}

/** The tool's config files to write: each asset at its path, except the user's own. */
export async function buildConfigFiles(
  deps: ConfigFilesDeps,
  tools: ToolCatalog,
  options: InstallRuntimeConfigRequest
): Promise<InstallationFile[]> {
  const files: InstallationFile[] = [];
  for (const [fileName, outputPath] of Object.entries(
    tools.aiProfile(options.toolId).configFiles()
  )) {
    const asset = deps.assets.loadConfigAsset(options.toolId, fileName);
    const content = typeof asset === "string" ? asset : JSON.stringify(asset, null, 2);
    const userOwned = await deps.trackedConfigFiles.execute({
      kind: "is-user-owned",
      relativePath: outputPath,
      projectRoot: options.projectRoot,
      manifest: options.manifest,
    });
    if (!userOwned) files.push(InstallationFile.hashing(outputPath, content));
  }
  return files;
}
