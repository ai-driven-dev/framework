// biome-ignore lint/plugin: hands the profile to the plugin translation pipeline; it narrows when installation declares its own profile input
import type { AiToolProfile } from "../../../tools/contract/tool-profile.js";
import type { InstalledPlugin } from "../../domain/plugins/installed-plugin.js";
import type { PluginPlacement } from "../tool-sections.js";

/** Nothing is deleted that `proven` did not first return. */
export interface UserScopePluginFileRemoval {
  /** Proven to sit inside the user scope and to be unedited since install. */
  proven(
    plugin: InstalledPlugin,
    tool: PluginPlacement,
    home: string
  ): Promise<ReadonlyMap<string, string>>;
  /** Deletes the files, and takes the plugin's rules out of the user guidance file listing them. */
  remove(
    files: ReadonlyMap<string, string>,
    tool: AiToolProfile,
    where: { projectRoot: string; home: string; plugin: string }
  ): Promise<void>;
}
