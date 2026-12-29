import { join } from "node:path";
import { parseJsonFile } from "../../../../shared/domain/merge.js";
import { whenAbsent } from "../../../../shared/domain/reading/json-file.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import type { McpConfigAnswers } from "../../../tools/contract/tool-profile.js";
import type { RecordedPlugin } from "../../domain/plugins/recorded-plugin.js";
import type { FlatMcpSection } from "../../ports/tool-sections.js";
import type { AssertProjectPathWithinRoot } from "../ownership/assert-project-path-within-root.use-case.js";

/** The plugin whose MCP servers leave the project config of one tool. */
export interface ProjectMcpRemoval {
  readonly plugin: RecordedPlugin;
  readonly tool: FlatMcpSection;
  readonly projectRoot: string;
}

/** The config file a removal would rewrite, with its new content. */
export interface ProjectMcpRewrite {
  readonly output: string;
  readonly content: string;
}

/** Writes nothing; `undefined` when there is nothing to take out. */
export class PlanProjectMcpRemoval {
  constructor(
    private readonly fs: FileReader,
    private readonly withinRoot: Pick<AssertProjectPathWithinRoot, "execute">
  ) {}

  async execute(removal: ProjectMcpRemoval): Promise<ProjectMcpRewrite | undefined> {
    const { plugin, tool, projectRoot } = removal;
    const mcp = tool.flatPluginMcp();
    if (mcp === null) return undefined;
    const output = join(
      projectRoot,
      await mcp.resolveOutputPath((relativePath) =>
        this.fs.fileExists(join(projectRoot, relativePath))
      )
    );
    await this.withinRoot.execute(projectRoot, output);
    const existing = await whenAbsent(() => this.fs.readFile(output), undefined);
    if (existing === undefined) return undefined;
    // Parsed first so a file cut short is refused by name, not by the parser's bare message.
    parseJsonFile(existing, output);
    const content = withoutPlugin(mcp, existing, {
      entries: plugin.provenance.mcpEntries,
      rulesGlob: tool.flatRulesPlacement(plugin.plugin.name)?.glob ?? null,
    });
    return content === existing ? undefined : { output, content };
  }
}

function withoutPlugin(
  mcp: McpConfigAnswers,
  existing: string,
  removed: { entries: ReadonlyMap<string, string>; rulesGlob: string | null }
): string {
  const { entries, rulesGlob } = removed;
  const withoutServers = entries.size === 0 ? existing : mcp.removePluginServers(existing, entries);
  return rulesGlob === null ? withoutServers : mcp.withoutInstruction(withoutServers, rulesGlob);
}
