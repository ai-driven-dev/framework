import { mkdir, mkdtemp, readdir, readFile, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, it, vi } from "vitest";
import { containerFactory } from "../../../src/composition/container.js";
import { createFrameworkBuildUseCase } from "../../../src/composition/contexts/translate.js";
import { createOutput } from "../../../src/composition/shared.js";
import { claude } from "../../../src/composition/tool-profiles/claude.js";
import { codexSpec } from "../../../src/composition/tool-profiles/codex.js";
import { copilot } from "../../../src/composition/tool-profiles/copilot.js";
import { cursor } from "../../../src/composition/tool-profiles/cursor.js";
import { kilo } from "../../../src/composition/tool-profiles/kilo.js";
import { opencode } from "../../../src/composition/tool-profiles/opencode.js";
import { InitProject } from "../../../src/contexts/installation/application/init-project.use-case.js";
import { UpdateGitignore } from "../../../src/contexts/installation/application/update-gitignore.use-case.js";
import type { HooksDescriptor } from "../../../src/contexts/tools/domain/formats/hooks/descriptor.js";
import { defineAiTool } from "../../../src/contexts/tools/domain/profile/define-tool.js";
import { SmolTomlCodec } from "../../../src/contexts/tools/infrastructure/smol-toml-codec.adapter.js";
import { render } from "../../../src/presentation/errors/error-translator.presenter.js";
import { posixRelative } from "../../../src/shared/domain/paths.model.js";
import type { AiToolId } from "../../../src/shared/domain/tool.js";
import { expectGolden } from "../../golden/testing/expect-golden.builder.js";
import { catalogOf } from "../../shared/testing/catalog-of.builder.js";
import { pathWithoutAidd } from "../../shared/testing/cli-sandbox.builder.js";
import { dependentsRecorded } from "../../shared/testing/host-record-reading.builder.js";
import {
  type PluginMarketplaceSource,
  pluginMarketplaceSource,
} from "../../shared/testing/plugin-marketplace-source.builder.js";
import { present } from "../../shared/testing/present.builder.js";
import { removeTree } from "../../shared/testing/remove-tree.builder.js";
import { REPOSITORY_ROOT } from "../../shared/testing/repository-root.builder.js";

/** Driven through the commands' use cases, against the real aidd-context and aidd-telemetry, plus aidd-orchestrator on `ROUTES_WITH_FLOWS`. */

// A worker thread's `process.env` never reaches `os.homedir()`: routes would share one profile.
vi.mock("node:os", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:os")>();
  return { ...actual, homedir: () => process.env.HOME ?? actual.homedir() };
});

const PLUGINS = ["aidd-context", "aidd-telemetry"] as const;
const FLOW_PLUGIN = "aidd-orchestrator";
const FIXTURES = join(import.meta.dirname, "..", "..", "fixtures", "hooks-routes");

type Route =
  | "native-build"
  | "flat-translate"
  | "plugin-install"
  | "plugin-install-twice"
  | "setup-plugins-reinstall"
  | "plugin-remove"
  | "clean";

/** Where aidd-orchestrator's gate and Stop hold reach each host: built natively, translated flat, and installed. */
const ROUTES_WITH_FLOWS: ReadonlySet<Route> = new Set([
  "native-build",
  "flat-translate",
  "plugin-install",
]);

const ROUTES: readonly Route[] = [
  "native-build",
  "flat-translate",
  "plugin-install",
  "plugin-install-twice",
  "setup-plugins-reinstall",
  "plugin-remove",
  "clean",
];

const CONFIG_FILES = new Set(["settings.json", "config.toml", "opencode.json", "kilo.jsonc"]);

interface Workspace {
  readonly root: string;
  readonly project: string;
  readonly home: string;
  readonly source: string;
}

const created: string[] = [];
let marketplaceSource: PluginMarketplaceSource;
let flowMarketplaceSource: PluginMarketplaceSource;

beforeAll(async () => {
  marketplaceSource = await pluginMarketplaceSource(PLUGINS);
  flowMarketplaceSource = await pluginMarketplaceSource([...PLUGINS, FLOW_PLUGIN]);
});

afterAll(async () => {
  await marketplaceSource.remove();
  await flowMarketplaceSource.remove();
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(created.splice(0).map((dir) => removeTree(dir)));
});

async function workspace(): Promise<Workspace> {
  const root = await realpath(await mkdtemp(join(tmpdir(), "aidd-hooks-routes-")));
  created.push(root);
  const project = join(root, "project");
  const home = join(root, "home");
  const source = join(root, "source");
  await mkdir(project, { recursive: true });
  await mkdir(home, { recursive: true });
  vi.stubEnv("HOME", home);
  vi.stubEnv("USERPROFILE", home);
  vi.stubEnv("XDG_CONFIG_HOME", join(home, ".config"));
  vi.stubEnv("AIDD_USER_CONFIG_DIR", join(home, ".config", "aidd"));
  vi.stubEnv("CODEX_HOME", join(home, ".codex"));
  vi.stubEnv("PATH", pathWithoutAidd());
  return { root, project, home, source };
}

async function writeSource(source: string, route: Route): Promise<void> {
  const chosen = ROUTES_WITH_FLOWS.has(route) ? flowMarketplaceSource : marketplaceSource;
  await chosen.linkAt(source);
}

type Deps = Awaited<ReturnType<typeof deps>>;

async function deps(project: string) {
  return containerFactory(catalogOf())(project, { verbose: false }, createOutput(false));
}

async function installTool(project: string, toolId: AiToolId): Promise<void> {
  const wired = await deps(project);
  await new InitProject(
    {
      fs: wired.shared.fs,
      manifestRepo: wired.shared.manifestRepo,
      updateGitignore: new UpdateGitignore(wired.shared.fs),
    },
    catalogOf()
  ).execute({
    projectRoot: project,
  });
  const install = { tools: catalogOf(), toolId, force: false, version: "1.0.0" };
  await wired.global.installAiToolWithPlugins.execute({
    ...install,
    projectRoot: project,
    propagatePlugins: false,
  });
}

async function installPlugin(project: string, toolId: AiToolId, plugin: string): Promise<void> {
  const wired = await deps(project);
  const pluginArg = join(REPOSITORY_ROOT, "plugins", plugin);
  const install = { pluginArg, toolIds: [toolId], tools: catalogOf(), interactive: false };
  await wired.plugin.installPlugin.execute({ ...install, projectRoot: project, yes: true });
}

async function build(
  ws: Workspace,
  toolId: AiToolId,
  route: "native-build" | "flat-translate"
): Promise<string | null> {
  const mode = route === "native-build" ? "marketplace" : "flat";
  const wired = await deps(ws.project);
  const out = join(ws.root, `out-${mode}`);
  await mkdir(out, { recursive: true });
  const useCase = createFrameworkBuildUseCase(
    catalogOf(),
    {
      fs: wired.shared.fs,
      assetProvider: wired.installation.assetProvider,
      logger: wired.shared.logger,
    },
    {
      target: toolId,
      mode,
      outDir: out,
      force: false,
    }
  );
  if (useCase === undefined) return null;
  await writeSource(ws.source, route);
  await useCase.execute({ sourceDir: ws.source, outDir: out, target: toolId, mode });
  return out;
}

async function walk(dir: string, found: string[] = []): Promise<string[]> {
  let entries: import("node:fs").Dirent[];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path, found);
    else found.push(path);
  }
  return found;
}

function isHookFile(rel: string): boolean {
  if (/(^|\/)(skills|agents|commands|rules|prompts|instructions)\//.test(rel)) return false;
  if (rel.startsWith(".aidd/") || basename(rel) === "manifest.json") return false;
  if (/hook/i.test(rel)) return true;
  return CONFIG_FILES.has(basename(rel)) || basename(rel) === "plugin.json";
}

async function sourceHookScripts(): Promise<Map<string, string>> {
  const scripts = new Map<string, string>();
  for (const plugin of [...PLUGINS, FLOW_PLUGIN]) {
    const dir = join(REPOSITORY_ROOT, "plugins", plugin, "hooks");
    for (const file of await walk(dir)) {
      const key = `${plugin}/${posixRelative(dir, file, process.platform)}`;
      scripts.set(key, await readFile(file, "utf8"));
    }
  }
  return scripts;
}

const ADAPTERS = join(import.meta.dirname, "..", "..", "..", "assets", "hooks-runtime");

const DESCRIPTORS: Readonly<Record<string, HooksDescriptor>> = {
  claude: present(claude.hooks),
  codex: present(defineAiTool(codexSpec, { toml: new SmolTomlCodec() }).hooks),
  copilot: present(copilot.hooks),
  cursor: present(cursor.hooks),
  opencode: present(opencode.hooks),
  kilo: present(kilo.hooks),
};

async function hostAdapters(): Promise<Map<string, string>> {
  const adapters = new Map<string, string>();
  // `parts/` holds what the adapters are generated from: no route delivers it.
  for (const file of (await readdir(ADAPTERS)).filter((name) => name.endsWith(".cjs"))) {
    adapters.set(await readFile(join(ADAPTERS, file), "utf8"), file);
  }
  for (const [tool, descriptor] of Object.entries(DESCRIPTORS)) {
    const adapter = descriptor.runtime?.adapter;
    if (adapter !== undefined && !adapters.has(adapter)) adapters.set(adapter, `for ${tool}`);
  }
  return adapters;
}

function normalize(text: string, ws: Workspace): string {
  return text
    .split(ws.root)
    .join("<root>")
    .split(REPOSITORY_ROOT)
    .join("<repo>")
    .replace(/"version": "[^"]*"/g, '"version": "<version>"');
}

/** A plugin descriptor carries much besides hooks; only its hooks reference is route output. */
function hooksOfDescriptor(content: string): string | null {
  const hooks = (JSON.parse(content) as { hooks?: unknown }).hooks;
  return hooks === undefined ? null : JSON.stringify({ hooks }, null, 2);
}

function byRelativePath(a: { rel: string }, b: { rel: string }): number {
  if (a.rel === b.rel) return 0;
  return a.rel < b.rel ? -1 : 1;
}

interface HookSources {
  readonly scripts: ReadonlyMap<string, string>;
  readonly adapters: ReadonlyMap<string, string>;
}

/** The plugin script a delivered file was copied from, by the path it arrives under. */
function pluginScriptOf(scripts: ReadonlyMap<string, string>, rel: string): string | undefined {
  const origin = [...scripts].find(([key]) => {
    const [plugin, ...rest] = key.split("/");
    return /\.c?js$/.test(rel) && rel.includes(`${plugin}/`) && rel.endsWith(`/${rest.join("/")}`);
  });
  return origin?.[1];
}

/** One delivered hook file as the snapshot shows it, or `null` for a descriptor with no hooks. */
async function hookFileSection(
  { label, rel, file }: { label: string; rel: string; file: string },
  sources: HookSources,
  ws: Workspace
): Promise<string | null> {
  const content = await readFile(file, "utf8");
  const shown = `${label}/${rel}`;
  const adapter = basename(rel) === "host.cjs" ? sources.adapters.get(content) : undefined;
  if (adapter !== undefined) {
    return `## ${shown}\nscript, identical to the host adapter ${adapter}\n`;
  }
  const origin = pluginScriptOf(sources.scripts, rel);
  if (origin !== undefined) {
    const verdict = origin === content ? "identical to" : "differs from";
    return `## ${shown}\nscript, ${verdict} the plugin source\n`;
  }
  const shownContent = basename(rel) === "plugin.json" ? hooksOfDescriptor(content) : content;
  return shownContent === null ? null : `## ${shown}\n${normalize(shownContent, ws)}\n`;
}

/** Scripts are pinned by path and bytes; everything a route composes is pinned in full. */
async function describeHookFiles(ws: Workspace, bases: readonly string[]): Promise<string> {
  const sources = { scripts: await sourceHookScripts(), adapters: await hostAdapters() };
  const sections: string[] = [];
  for (const base of bases) {
    const label = posixRelative(ws.root, base, process.platform);
    const found = (await walk(base)).map((file) => ({
      file,
      rel: posixRelative(base, file, process.platform),
    }));
    const hookFiles = found.sort(byRelativePath).filter(({ rel }) => isHookFile(rel));
    for (const { file, rel } of hookFiles) {
      const section = await hookFileSection({ label, rel, file }, sources, ws);
      if (section !== null) sections.push(section);
    }
  }
  return sections.length === 0 ? "no hook file\n" : sections.join("\n");
}

type RecordedManifest = NonNullable<Awaited<ReturnType<Deps["shared"]["manifestRepo"]["load"]>>>;

type RegistrationRecords = Awaited<ReturnType<Deps["shared"]["manifestRepo"]["loadRecords"]>>;
type RecordedPlugin = ReturnType<RecordedManifest["getRecordedPlugins"]>[number];

function recordedPluginLines(
  ws: Workspace,
  header: { scope: string; toolId: string },
  recorded: RecordedPlugin,
  registrations: RegistrationRecords extends Map<unknown, infer Record> ? Record | undefined : never
): string[] {
  const { plugin } = recorded;
  const hookFiles = [...plugin.files.keys()]
    .filter((f) => /hook/i.test(f) && !f.includes("/skills/"))
    .sort();
  const projectHooks = JSON.stringify(recorded.provenance.projectHooks ?? null, null, 2);
  const dependents = dependentsRecorded(registrations, plugin.name).map(
    (dependent) => `<root>/${posixRelative(ws.root, dependent, process.platform)}`
  );
  return [
    `${header.scope} ${header.toolId} ${plugin.name} scope=${plugin.scope}: ${hookFiles.length} hook files`,
    ...hookFiles.map((f) => `  ${f}`),
    `  projectHooks ${projectHooks}`,
    `  dependents ${JSON.stringify(dependents)}`,
  ];
}

async function recordedPlugins(
  ws: Workspace,
  manifest: RecordedManifest | null,
  records: RegistrationRecords,
  scope: string
): Promise<string[]> {
  if (manifest === null) return [`${scope}: no manifest`];
  const lines: string[] = [];
  for (const toolId of manifest.getInstalledToolIds()) {
    const registrations = records.get(toolId);
    for (const plugin of manifest.getRecordedPlugins(toolId)) {
      lines.push(...recordedPluginLines(ws, { scope, toolId }, plugin, registrations));
    }
    lines.push(
      `${scope} ${toolId} nativeRegistrations pluginRefs ${JSON.stringify(registrations?.pluginRefs ?? null)}`
    );
  }
  return lines.length === 0 ? [`${scope}: no plugin recorded`] : lines;
}

async function pluginsRecorded(ws: Workspace): Promise<string> {
  const wired = await deps(ws.project);
  const lines = [
    ...(await recordedPlugins(
      ws,
      await wired.shared.manifestRepo.load(),
      await wired.shared.manifestRepo.loadRecords(),
      "project"
    )),
    ...(await recordedPlugins(
      ws,
      await wired.shared.userManifestRepo.load(),
      await wired.shared.userManifestRepo.loadRecords(),
      "machine"
    )),
  ];
  return `${normalize(lines.join("\n"), ws)}\n`;
}

/** `setup --plugins` reinstalls with `replace: true`: existing entries are dropped and added. */
async function reinstallThroughSetup(ws: Workspace): Promise<string> {
  await writeSource(ws.source, "setup-plugins-reinstall");
  const wired = await deps(ws.project);
  await wired.marketplace.addMarketplace.execute({
    source: { kind: "local", path: ws.source },
    name: "hooks-routes",
    scope: "project",
    projectRoot: ws.project,
    autoTrust: true,
  });
  const options = {
    projectRoot: ws.project,
    mode: "named",
    pluginNames: [...PLUGINS],
    interactive: false,
    tools: catalogOf(),
  } as const;
  await wired.setup.choosePlugins.execute(options);
  const before = await describeHookFiles(ws, [ws.project, ws.home]);
  let outcome = "setup over installed plugins resolved";
  try {
    await wired.setup.choosePlugins.execute(options);
  } catch (error) {
    outcome = `setup over installed plugins threw ${(error as Error).constructor.name}: ${normalize(render(error), ws)}`;
  }
  const after = await describeHookFiles(ws, [ws.project, ws.home]);
  if (!/^## .*hook/im.test(after))
    return `${outcome}\nno hook file written without the host binary`;
  return `${outcome}\nhook files unchanged by the second run: ${before === after}`;
}

async function recordedReport(ws: Workspace, bases: readonly string[]): Promise<string> {
  return `${await describeHookFiles(ws, bases)}\n# recorded\n${await pluginsRecorded(ws)}`;
}

async function secondInstall(ws: Workspace, toolId: AiToolId): Promise<string> {
  try {
    await installPlugin(ws.project, toolId, "aidd-context");
    return "second install resolved";
  } catch (error) {
    return `second install threw ${(error as Error).constructor.name}: ${normalize(render(error), ws)}`;
  }
}

/** The routes that start from the tool and its plugins installed in a project. */
async function runOnInstalled(ws: Workspace, route: Route, toolId: AiToolId): Promise<string> {
  const bases = [ws.project, ws.home];
  if (route === "plugin-install") return recordedReport(ws, bases);
  if (route === "plugin-install-twice") {
    return `${await secondInstall(ws, toolId)}\n\n${await recordedReport(ws, bases)}`;
  }
  const wired = await deps(ws.project);
  if (route === "plugin-remove") {
    const removal = { pluginName: "aidd-context", toolIds: [toolId] };
    await wired.plugin.removePlugin.execute({ ...removal, projectRoot: ws.project });
    return recordedReport(ws, bases);
  }
  const clean = { force: true, interactive: false, tools: catalogOf() };
  await wired.clean.cleanProject.execute({ ...clean, projectRoot: ws.project });
  return recordedReport(ws, bases);
}

async function run(route: Route, toolId: AiToolId): Promise<string> {
  const ws = await workspace();
  if (route === "native-build" || route === "flat-translate") {
    const out = await build(ws, toolId, route);
    if (out === null) return "route not supported by this tool\n";
    return describeHookFiles(ws, [out]);
  }
  await installTool(ws.project, toolId);
  if (route === "setup-plugins-reinstall") {
    return `${await reinstallThroughSetup(ws)}\n\n${await describeHookFiles(ws, [ws.project, ws.home])}\n# recorded\n${await pluginsRecorded(ws)}`;
  }
  await installPlugin(ws.project, toolId, "aidd-context");
  await installPlugin(ws.project, toolId, "aidd-telemetry");
  if (ROUTES_WITH_FLOWS.has(route)) await installPlugin(ws.project, toolId, FLOW_PLUGIN);
  return runOnInstalled(ws, route, toolId);
}

describe("the hook files every route writes and removes, per tool", () => {
  for (const toolId of catalogOf().idsInCanonicalOrder("ai")) {
    describe(toolId, () => {
      for (const route of ROUTES) {
        it(`${route} leaves exactly the pinned hook files`, async () => {
          const actual = await run(route, toolId);

          await expectGolden(join(FIXTURES, toolId, `${route}.txt`), actual, { format: "text" });
        });
      }
    });
  }
});
