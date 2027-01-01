// `docs/COMPATIBILITY.md` is rendered from the stored file by `scripts/sync-generated-docs.mjs`.

import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, posix, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { AiToolProfile } from "../../src/contexts/tools/contract/tool-profile.js";
import { foldsFlatMcp } from "../../src/contexts/translate/domain/rules/flat-mcp.js";
import { BundledSchemaProviderAdapter } from "../../src/contexts/translate/infrastructure/schema-provider.js";
import { AjvSchemaValidatorAdapter } from "../../src/contexts/translate/infrastructure/schema-validator.js";
import { hostedCatalogOf } from "../../src/orchestration/marketplace/publish/hosted-catalog.js";
import type {
  ArtifactContract,
  ToolBuildContract,
} from "../../src/shared/domain/materialization/build-contract.js";
import type { PluginPresence } from "../../src/shared/domain/materialization/plugin-presence.js";
import { BundledAssetProviderAdapter } from "../../src/shared/infrastructure/asset-loader.js";
import { pluginModeOf } from "../contexts/tools/testing/plugin-mode.builder.js";
import { buildTree } from "../contexts/translate/testing/build-tree.builder.js";
import { CapturingLogger } from "../shared/testing/capturing-logger.fake.js";
import { catalogOf, registeredAiConfig } from "../shared/testing/catalog-of.builder.js";
import { InMemoryFileAdapter } from "../shared/testing/in-memory-file-adapter.fake.js";
import { mergingFiles } from "../shared/testing/merging-files.builder.js";
import { registeredTools } from "../shared/testing/registered-tools.builder.js";
import { removeTreeSync } from "../shared/testing/remove-tree.builder.js";
import { REPOSITORY_ROOT } from "../shared/testing/repository-root.builder.js";
import { expectGolden } from "./testing/expect-golden.builder.js";

const SNAPSHOT_FILE = join(REPOSITORY_ROOT, "cli/tests/golden/snapshots/tool-support/surface.json");

const SURFACES = ["skills", "agents", "mcp", "hooks", "rules", "commands"] as const;
type Surface = (typeof SURFACES)[number];

/** `no` is a surface the build contract does not carry; `bridge` is a hooks surface a
 * tool reaches through a generated event bridge instead of a hooks file of its own. */
type Support = "yes" | "bridge" | "no";

/** What `aidd setup --global` gives the tool: whole plugins, plugins whose hooks stay a project's, the
 * skills and agents it copies, or nothing. */
type EveryProject = "yes" | "no-hooks" | "skills-agents" | "no";

interface ToolSupport {
  id: string;
  name: string;
  directory: string;
  pluginMode: string | null;
  /** The tool's own CLI that `aidd` drives to register plugins, or null. */
  nativeCli: string | null;
  /** The directory of the project where the tool loads each plugin's tree that `aidd` writes there
   * itself, a native plugin install and no marketplace the tool could register; or null. */
  pluginTree: string | null;
  /** Whether a host takes the tool's marketplace as a Git catalog with no login. */
  hostedCatalog: boolean;
  /** The files `aidd-context:02-project-memory` wires for the tool. */
  memoryFiles: string[];
  everyProject: EveryProject;
  /** What the build carries per output layout the tool supports. */
  builds: Record<string, Record<Surface, Support>>;
}

const ONE_SERVER: PluginPresence = {
  hasAgents: false,
  agentsList: [],
  skillsList: [],
  hasCommands: false,
  hasHooksJson: false,
  hooks: {},
  hasMcpJson: true,
  mcpServers: { probe: {} },
};

/** Whether the plugin manifest the build synthesizes carries a plugin's servers itself. */
function carriesMcpInManifest(build: ToolBuildContract): boolean {
  return "mcpServers" in (build.synthesizeManifest?.({}, ONE_SERVER) ?? {});
}

/** What one layout's build carries: a build file, the config artifact the build folds MCP into, or the
 * manifest that carries it. */
function supportOf(surface: Surface, build: ToolBuildContract): Support {
  if (surface === "mcp" && (foldsFlatMcp(build) || carriesMcpInManifest(build))) return "yes";
  const declared: Partial<Record<string, ArtifactContract>> = build.artifacts;
  const contract = declared[surface];
  if (!contract?.supported) return "no";
  if (surface === "hooks" && contract.skipHooksJson === true && contract.hooksBridge) {
    return "bridge";
  }
  return "yes";
}

const MEMORY_SCRIPT = join(
  REPOSITORY_ROOT,
  "plugins/aidd-context/skills/02-project-memory/scripts/project-memory.cjs"
);

/** Read from the skill's own script, run in an empty project: a tool it does not know fails here. */
function memoryFilesOf(id: string): string[] {
  const project = mkdtempSync(join(tmpdir(), "aidd-memory-files-"));
  try {
    const run = spawnSync(process.execPath, [MEMORY_SCRIPT, "wire", id], {
      cwd: project,
      encoding: "utf8",
    });
    if (run.status !== 0) throw new Error(`no memory wiring for ${id}: ${run.stderr}`);
    return readdirSync(project, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name).slice(project.length + 1))
      .map((file) => file.replaceAll("\\", "/"))
      .sort();
  } finally {
    removeTreeSync(project);
  }
}

function everyProjectOf(tool: ReturnType<typeof registeredAiConfig>): EveryProject {
  const plugins = tool.plugins();
  if (plugins === null || !tool.supportsUserScopeActivation()) return "no";
  if (tool.nativeActivation() !== undefined || tool.pluginServer() !== undefined) return "yes";
  if (plugins.globalFiles() !== null) return "skills-agents";
  return plugins.deliversHooksToProject() ? "no-hooks" : "yes";
}

function pluginTreeOf(plugins: ReturnType<AiToolProfile["plugins"]>): string | null {
  if (plugins?.kind !== "native" || plugins.requiresUserScope()) return null;
  // The directory holding one plugin's own, which the answers name only through a plugin.
  return plugins.materializesFromBuiltTree()
    ? `${posix.dirname(plugins.pluginOutputDir("p").slice(0, -1))}/`
    : null;
}

function buildsOf(tool: AiToolProfile): ToolSupport["builds"] {
  const builds: ToolSupport["builds"] = {};
  for (const mode of MODES) {
    const contract = tool.buildContract(mode);
    if (contract === null) continue;
    builds[mode] = Object.fromEntries(
      SURFACES.map((surface) => [surface, supportOf(surface, contract)])
    ) as Record<Surface, Support>;
  }
  return builds;
}

function capture(): ToolSupport[] {
  const support: ToolSupport[] = [];
  for (const id of catalogOf().idsInCanonicalOrder("ai")) {
    const tool = registeredAiConfig(id);
    const plugins = tool.plugins();
    support.push({
      id,
      name: tool.displayName,
      directory: tool.directory,
      pluginMode: plugins === null ? null : pluginModeOf(plugins),
      nativeCli: tool.nativeActivation()?.hostBinary() ?? null,
      pluginTree: pluginTreeOf(plugins),
      hostedCatalog: hostedCatalogOf(tool) !== undefined,
      memoryFiles: memoryFilesOf(id),
      everyProject: everyProjectOf(tool),
      builds: buildsOf(tool),
    });
  }
  return support;
}

const MODES = ["marketplace", "flat"] as const;
const SOURCE = resolve("/support-source").replaceAll("\\", "/");
const OUT = resolve("/support-out").replaceAll("\\", "/");
const RULE_TEXT = "Indent with tabs.";
const COMMAND_TEXT = "Greet the person.";

interface Layout {
  readonly tool: AiToolProfile;
  readonly mode: (typeof MODES)[number];
  readonly contract: ToolBuildContract;
}

function layoutsOf(id: Parameters<typeof registeredAiConfig>[0]): Layout[] {
  const tool = registeredAiConfig(id);
  return MODES.flatMap((mode) => {
    const contract = tool.buildContract(mode);
    return contract === null ? [] : [{ tool, mode, contract }];
  });
}

/** What one build writes of a plugin that ships a rule and a command. */
async function deliveredBy({
  tool,
  mode,
  contract,
}: Layout): Promise<Record<"rules" | "commands", Support>> {
  const fs = new InMemoryFileAdapter();
  const plugin = `${SOURCE}/plugins/demo`;
  const entry = { name: "demo", source: "./plugins/demo", description: "Demo" };
  fs.setFile(
    `${SOURCE}/.claude-plugin/marketplace.json`,
    JSON.stringify({ name: "probe", owner: { name: "probe" }, plugins: [entry] })
  );
  fs.setFile(
    `${plugin}/.claude-plugin/plugin.json`,
    JSON.stringify({ name: "demo", version: "1.0.0", description: "Demo" })
  );
  fs.setFile(`${plugin}/rules/style.md`, `---\npaths:\n  - "**/*.ts"\n---\n\n${RULE_TEXT}\n`);
  fs.setFile(`${plugin}/commands/hi.md`, `---\ndescription: Greet\n---\n\n${COMMAND_TEXT}\n`);
  await fs.createDirectory(OUT);
  await buildTree(
    mergingFiles(fs),
    new AjvSchemaValidatorAdapter(),
    new BundledAssetProviderAdapter(registeredTools()),
    new CapturingLogger(),
    contract,
    mode,
    false,
    new BundledSchemaProviderAdapter()
  ).execute({ sourceDir: SOURCE, outDir: OUT, target: tool.toolId, mode });
  const written = fs.listUnder(OUT).map((path) => fs.getFile(path) ?? "");
  const holds = (text: string): Support =>
    written.some((content) => content.includes(text)) ? "yes" : "no";
  return { rules: holds(RULE_TEXT), commands: holds(COMMAND_TEXT) };
}

describe("tool support surface", () => {
  it("records a rule or a command as supported only where a build writes it", async () => {
    const layouts = catalogOf().idsInCanonicalOrder("ai").flatMap(layoutsOf);
    const recorded = layouts.map(({ tool, mode }) => {
      const { rules, commands } = buildsOf(tool)[mode];
      return [tool.toolId, mode, { rules, commands }];
    });
    const delivered = await Promise.all(
      layouts.map(async (layout) => [layout.tool.toolId, layout.mode, await deliveredBy(layout)])
    );
    expect(recorded).toEqual(delivered);
  });

  it("matches the stored record of what each tool is declared to support", async () => {
    await expectGolden(SNAPSHOT_FILE, capture());
  });
});
