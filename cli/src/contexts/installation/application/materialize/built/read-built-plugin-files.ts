import { join, posix } from "node:path";
import { FileHash } from "../../../../../shared/domain/file-hash.js";
import { InstallationFile } from "../../../../../shared/domain/installation-file.js";
import { posixRelative } from "../../../../../shared/domain/paths.model.js";
import type { FileReader } from "../../../../../shared/ports/file-reader.js";
// biome-ignore lint/plugin: hands the profile to the built-tree ownership check; it narrows when installation declares its own profile input
import type { AiToolProfile } from "../../../../tools/contract/tool-profile.js";

/** Where a built tree lives and how its paths are spelled. */
export interface BuiltTreeLocation {
  builtDir: string;
  platform: string;
}

/** What picks a plugin's files out of a flat build. */
export interface FlatBuildSelection {
  name: string;
  tool: AiToolProfile;
  /** Files the plugin owns that the tool's path rules do not recognise, such as its hooks. */
  extraPaths: ReadonlySet<string>;
}

// A flat build emits the whole marketplace into one workspace: agents are namespaced `<plugin>-<name>`, commands sit under `commands/<plugin>/`, skills keep their subtree since a script can `require()` a sibling. Hook paths are matched by path, not name: the loader's runtime module is renamed to the plugin's name.
export async function readBuiltFlatFiles(
  fs: FileReader,
  built: BuiltTreeLocation,
  selection: FlatBuildSelection
): Promise<InstallationFile[]> {
  const { builtDir, platform } = built;
  const { name, tool, extraPaths } = selection;
  const files: InstallationFile[] = [];
  for (const abs of await fs.listFilesRecursive(builtDir)) {
    const rel = posixRelative(builtDir, abs, platform);
    if (!tool.ownsFlatPath(rel, name) && !extraPaths.has(rel)) continue;
    const content = await fs.readFile(abs);
    files.push(new InstallationFile({ relativePath: rel, content, hash: FileHash.of(content) }));
  }
  return files;
}

/** A built plugin tree is read for a native tool alone, the only kind that names such a directory. */
export function pluginRootIn(tool: AiToolProfile, name: string): string {
  const plugins = tool.plugins();
  if (plugins?.kind !== "native") throw new Error(`${tool.toolId} keeps no plugin directory`);
  return plugins.pluginOutputDir(name);
}

/** A plugin's built subtree, each path prefixed by `root`: the directory the tool keeps it in. */
export async function readBuiltUserPluginFiles(
  fs: FileReader,
  built: { builtDir: string; name: string; root: string; platform: string }
): Promise<InstallationFile[]> {
  const { builtDir, name, root, platform } = built;
  const pluginSrc = join(builtDir, "plugins", name);
  const absPaths = await fs.listFilesRecursive(pluginSrc);
  return Promise.all(
    absPaths.map(async (abs) => {
      const rel = posixRelative(pluginSrc, abs, platform);
      const content = await fs.readFile(abs);
      return new InstallationFile({
        relativePath: posix.join(root, rel),
        content,
        hash: FileHash.of(content),
      });
    })
  );
}

/** The files an install keeps, from a built tree read with every path prefixed by `root`. */
export function withoutDroppedFiles(
  files: InstallationFile[],
  root: string,
  drops: (relativePath: string) => boolean
): InstallationFile[] {
  return files.filter((file) => !drops(file.relativePath.slice(root.length)));
}
