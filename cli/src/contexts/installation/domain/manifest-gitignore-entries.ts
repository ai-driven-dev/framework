import { AIDD_DIR } from "../../../shared/domain/layout/aidd-layout.js";
import type { ToolId } from "../../../shared/domain/tool.js";
import type { Manifest } from "./manifest.js";

/** Install adds exactly these and `clean` removes exactly the same set, so neither can drift. */
export function aiddGitignoreEntries(
  manifest: Manifest,
  machineLocalFilesOf: (toolId: ToolId) => readonly string[]
): string[] {
  const machineLocal = manifest
    .getInstalledToolIds()
    .flatMap((toolId) => machineLocalFilesOf(toolId));
  return [`${AIDD_DIR}/cache/`, ...new Set(machineLocal)];
}
