import { basename } from "../paths.model.js";
import type { FlatArtifactLayout } from "./flat-paths.js";

/** A tool scanning one commands folder without descending reads a file there, named for its plugin. */
export function commandFilePath(layout: FlatArtifactLayout, plugin: string, name: string): string {
  const file = basename(name);
  return layout.commandsDir === null
    ? `${layout.directory}commands/${plugin}/${file}`
    : `${layout.commandsDir}${plugin}-${file}`;
}
