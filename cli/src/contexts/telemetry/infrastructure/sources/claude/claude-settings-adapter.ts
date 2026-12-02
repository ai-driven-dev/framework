import { join } from "node:path";
import type { RetentionSettingsSource } from "../../../ports/switch/retention-settings-source.js";
import { readTextIfPresent } from "../../reading/text-file.js";

/** Read only. Limit: `host-registration` reads the same files; duplicated here because the context map gives `telemetry` no edge to it. */
export class ClaudeSettingsAdapter implements RetentionSettingsSource {
  constructor(
    private readonly claudeConfigDir: string,
    /** The directory a project keeps its Claude Code settings in. */
    private readonly projectDir = ".claude"
  ) {}

  async texts(root: string): Promise<readonly (string | null)[]> {
    return Promise.all([
      readTextIfPresent(join(root, this.projectDir, "settings.local.json")),
      readTextIfPresent(join(root, this.projectDir, "settings.json")),
      readTextIfPresent(join(this.claudeConfigDir, "settings.json")),
    ]);
  }
}
