import type { AiToolId } from "../tool.js";

/** Delivered, not skipped, but runs only once a precondition outside the install is met, unlike `PluginTranslationSkip`. */
export interface PluginInstallNotice {
  readonly pluginName: string;
  readonly component: "hooks";
  readonly toolId: AiToolId;
  readonly message: string;
}

export type ReadonlyNoticeList = readonly PluginInstallNotice[];
