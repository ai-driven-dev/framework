import { join } from "node:path";
import type { InstallationFile } from "../../../../shared/domain/installation-file.js";
import type { AiToolId } from "../../../../shared/domain/tool.js";
import type { AssetProvider } from "../../../../shared/ports/asset-provider.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import type { ConfigWrite } from "../../../tools/contract/tool-profile.js";

interface InstallConfigRequest {
  writes: readonly ConfigWrite[];
  projectRoot: string;
  assetProvider?: AssetProvider;
  toolId?: AiToolId;
}

export class InstallConfig {
  constructor(private readonly fs: FileReader) {}

  async execute(options: InstallConfigRequest): Promise<InstallationFile[]> {
    return this.staticFiles(options);
  }

  private async staticFiles(options: InstallConfigRequest): Promise<InstallationFile[]> {
    const files: InstallationFile[] = [];
    for (const write of options.writes) {
      if (write.kind !== "settings") continue;
      const file = await this.processStaticWrite(write, options);
      if (file !== null) files.push(file);
    }
    return files;
  }

  private async processStaticWrite(
    write: ConfigWrite & { kind: "settings" },
    options: InstallConfigRequest
  ): Promise<InstallationFile | null> {
    const { assetProvider, toolId } = options;
    const content = write.capability.resolveStaticContent(
      assetProvider === undefined || toolId === undefined
        ? undefined
        : (fileName) => assetProvider.loadConfigAsset(toolId, fileName)
    );
    if (content === null) return null;
    const relativePath = await this.resolveOutputPath(write, options.projectRoot);
    return write.capability.fileOf(content, { relativePath });
  }

  /** The file a project already keeps, or undefined for a file that lands at its own path. */
  private async resolveOutputPath(
    write: ConfigWrite,
    projectRoot: string
  ): Promise<string | undefined> {
    if (write.kind === "hooks") return undefined;
    return write.capability.resolveOutputPath((relativePath) =>
      this.fs.fileExists(join(projectRoot, relativePath))
    );
  }
}
