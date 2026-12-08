import { join } from "node:path";
import { hooksFilePath } from "../../../../shared/domain/materialization/artifact-path.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../../shared/ports/file-writer.js";
import type { Logger } from "../../../../shared/ports/logger.js";
import { mergeFlatHooks } from "../../domain/flat-layout.js";
import type { ConfigFiles } from "../../ports/config-files.js";
import type { FlatHooksStep } from "../../ports/flat-plugin-writer.js";

type FlatFiles = FileReader & FileWriter & ConfigFiles;

/** Merged into the hooks file the tool's plugins share; a tool with none gets nothing here. */
export async function writeFlatHooks(
  fs: FlatFiles,
  logger: Logger,
  { target, artifact, pluginName, hooksJson, carriesRelease }: FlatHooksStep
): Promise<number> {
  const file = artifact.skipHooksJson ? undefined : artifact.hooksFile;
  if (file === undefined || !("shared" in file.at)) return 0;
  const shownPath = hooksFilePath(file, pluginName);
  const destPath = join(target.outDir, shownPath);
  const existing = await readSharedHooksTarget(fs, { destPath });
  const { content, warnings } = mergeFlatHooks({ file, contract: target.contract }, existing, {
    json: hooksJson,
    plugin: pluginName,
    carriesRelease,
  });
  for (const w of warnings) logger.warn(w);
  await fs.writeConfigText(destPath, content);
  return 1;
}

async function readSharedHooksTarget(
  fs: FlatFiles,
  target: { destPath: string }
): Promise<string | null> {
  return (await fs.fileExists(target.destPath)) ? fs.readConfigFile(target.destPath) : null;
}
