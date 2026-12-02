import { join } from "node:path";
import type { Environment } from "../../../../shared/ports/environment.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import type { AgentModelAnswers } from "../../../tools/contract/tool-profile.js";
import type { AgentModelSection, InstallationCatalog } from "../../ports/tool-sections.js";

export interface MainSessionLocation {
  readonly models: AgentModelAnswers | null;
  readonly path: string | undefined;
}

/** What LocateMainSession is built from. */
export interface LocateMainSessionDeps {
  readonly fs: FileReader;
  readonly homedir: () => string;
  readonly environment: Environment;
}

/** Where a host's main session reads its model, and what that host answers about its models. */
export class LocateMainSession {
  constructor(
    private readonly deps: LocateMainSessionDeps,
    private readonly tools: InstallationCatalog
  ) {}

  /** Both absent for a host aidd does not drive; the path alone absent where aidd leaves the main session alone. */
  async execute(host: string): Promise<MainSessionLocation> {
    const id = this.tools.aiToolId(host);
    if (id === null) return { models: null, path: undefined };
    const profile = this.tools.aiProfile(id);
    return { models: profile.agentModels(), path: await this.settingsPath(profile) };
  }

  /** A tool declaring no user settings file reads its main settings file: a JSONC file outranks its JSON twin, which is used only when it alone exists. */
  private async settingsPath(profile: AgentModelSection): Promise<string | undefined> {
    const settings = profile.agentModels()?.mainSettings() ?? null;
    if (settings === null) return undefined;
    const home = this.deps.homedir();
    const own = profile
      .nativeActivation()
      ?.userSettingsFile(home, (name) => this.deps.environment.get(name));
    if (own !== undefined) return own;
    const globalDir = profile.plugins()?.globalFiles()?.dir(home);
    // No registered tool reaches this; kept as a known mutation survivor.
    if (globalDir === undefined) return undefined;
    const path = join(globalDir, settings.file);
    const twin = path.replace(/c$/, "");
    return !(await this.deps.fs.fileExists(path)) && (await this.deps.fs.fileExists(twin))
      ? twin
      : path;
  }
}
