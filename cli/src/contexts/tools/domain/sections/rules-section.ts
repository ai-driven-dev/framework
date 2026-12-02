import {
  type FlatArtifactLayout,
  flatRulesPlacement,
  rulesGlobOf,
} from "../../../../shared/domain/materialization/flat-paths.js";
import type { RulesIndexAnswers } from "../../contract/tool-profile.js";
import {
  AGENTS_FILE,
  addAgentsRulesGlob,
  removeAgentsRulesGlob,
} from "../formats/agents-rules-index.js";

type RulesSectionParams = {
  toolSuffix: string;
  inputSuffix?: string;
  listedInAgentsFile?: FlatArtifactLayout;
  buildInstallPath: (fileName: string) => string | null;
  convertFrontmatter: (fm: Record<string, unknown>) => Record<string, unknown>;
};

export class RulesSection {
  readonly #params: RulesSectionParams;

  constructor(params: RulesSectionParams) {
    this.#params = params;
  }

  /** Long on purpose: it reaches no output and no disk, and a short one could collide with a real rule name. */
  static readonly #PROBE_STEM = "aidd-installed-location-probe";

  /** Asked of the installer because only `buildInstallPath` knows the installed shape; `null` when nothing is installed for the name or its stem was rewritten past recognition. */
  installedLocation(): { readonly directory: string; readonly extension: string } | null {
    const suffix = this.#params.inputSuffix ?? this.#params.toolSuffix;
    const installed = this.buildInstallPath(`${RulesSection.#PROBE_STEM}${suffix}`);
    if (installed === null) return null;
    const lastSlash = installed.lastIndexOf("/");
    const stemAt = installed.indexOf(RulesSection.#PROBE_STEM, lastSlash + 1);
    if (stemAt === -1) return null;
    return {
      directory: installed.slice(0, lastSlash + 1),
      extension: installed.slice(stemAt + RulesSection.#PROBE_STEM.length),
    };
  }

  /** The file listing a plugin's rules, for a tool that reads no rules folder; null for any other. */
  agentsIndex(): RulesIndexAnswers | null {
    const layout = this.#params.listedInAgentsFile;
    if (layout === undefined) return null;
    return {
      relativePath: AGENTS_FILE,
      globIn: (plugin, paths) => rulesGlobOf(flatRulesPlacement(layout, plugin), paths),
      globOf: (plugin) => flatRulesPlacement(layout, plugin)?.glob ?? null,
      withGlob: addAgentsRulesGlob,
      withoutGlob: removeAgentsRulesGlob,
    };
  }

  buildInstallPath(fileName: string): string | null {
    return this.#params.buildInstallPath(fileName);
  }

  convertFrontmatter(fm: Record<string, unknown>): Record<string, unknown> {
    return this.#params.convertFrontmatter(fm);
  }
}
