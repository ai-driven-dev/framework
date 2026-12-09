import type { ShippedHooks } from "../../../../shared/domain/materialization/build-contract.js";
import { rewritePluginRootInJson } from "../../../../shared/domain/materialization/plugin-root-path-rewrite.js";
import { HOST_ADAPTER_PATH } from "../../../../shared/domain/plugin/canon-paths.js";
import type { ProjectHookEntry } from "../../contract/tool-vocabulary.js";
import { toBase64 } from "../formats/base64.js";
import type { HookEventMap } from "../formats/hooks/descriptor.js";
import { hostToolNamesMatching, matcherNamesNoToolWarning } from "../formats/host-tool-names.js";
import { pluginScriptPath, SCRIPTS } from "./hooks-merge.js";
import { routeEvents } from "./hooks-route.js";
import { unmappedEventWarning } from "./hooks-warnings.js";
import type { PluginHookItem, PluginHooksShape, PluginMatcherGroup } from "./plugin-hooks-shape.js";

/** The host needs JSON stdout even when silent, and `{}` before a tool is a deny. */
/** `silent` is a JS expression: the program sits inside a double-quoted shell argument. */
const jsonResponse = (silent: string, projectRoot: string) =>
  `const p=require('node:child_process').spawn(Buffer.from(process.argv[1],'base64').toString(),{shell:true,cwd:'${projectRoot}',stdio:['inherit','pipe','inherit']});` +
  "let empty=true;p.stdout.on('data',d=>{empty=false;process.stdout.write(d)});" +
  `p.on('close',c=>{if(empty)process.stdout.write(${silent});process.exitCode=c??1});`;

/** The events whose handlers are grouped under the tools they run for. */
const TOOL_EVENTS: ReadonlySet<string> = new Set(["PreToolUse", "PostToolUse"]);

export type HandlerGroup = { matcher: string; hooks: ProjectHookEntry[] };
export interface WrappedCommandHooksTarget {
  readonly label: string;
  /** Absent, the host runs it from the folder holding `scriptsDir`, one level below the root. */
  readonly runsFrom?: {
    readonly projectRoot: string;
    readonly pluginDir: (plugin: string) => string;
  };
  /** The host event where a PostToolUse answer can reach the model, when PostToolUse takes none. */
  /** There, the plugin carrying the release gets a handler releasing all plugins' held answers. */
  readonly releasesPostToolAnswersAt?: string;
  readonly descriptor: {
    readonly flat: { readonly scriptsDir: string };
    readonly eventMap: HookEventMap;
    /** The host's name of each tool a plugin's matcher names, by the name the plugin gives it. */
    readonly toolNames: ReadonlyMap<string, string>;
  };
}

const runsCommand = (hook: PluginHookItem): hook is PluginHookItem & ProjectHookEntry =>
  typeof hook.command === "string";

const toHandler =
  (event: string, projectRoot: string) =>
  (hook: ProjectHookEntry): ProjectHookEntry => ({
    type: "command",
    command: `node -e "${jsonResponse(event === "PreToolUse" ? "JSON.stringify({decision:'allow'})" : "'{}'", projectRoot)}" ${toBase64(hook.command)}`,
    timeout: hook.timeout,
  });

/** Undefined when it selects no tool the host has; no matcher asks for every tool. */
function hostMatcher(target: WrappedCommandHooksTarget, matcher: string | undefined) {
  if (matcher === undefined) return "*";
  const names = hostToolNamesMatching(matcher, target.descriptor.toolNames);
  return names.length > 0 ? names.join("|") : undefined;
}

/** Where a script a plugin names sits from the project root. */
function scriptPathOf(
  target: WrappedCommandHooksTarget,
  at: { pluginName: string; suffix: string; locate: (pluginPath: string) => string }
): string {
  const { pluginName, suffix, locate } = at;
  if (target.runsFrom !== undefined) return `${target.runsFrom.pluginDir(pluginName)}${suffix}`;
  return suffix.startsWith(SCRIPTS)
    ? pluginScriptPath(target.descriptor.flat.scriptsDir, pluginName, suffix)
    : locate(suffix);
}

/** Seconds the handler that releases a held answer may run: it only reads one small file. */
const RELEASE_TIMEOUT = 5;

function addReleaseHandler(
  target: WrappedCommandHooksTarget,
  { plugin: pluginName, locate = (pluginPath) => pluginPath, carriesRelease }: ShippedHooks,
  handlers: Record<string, (ProjectHookEntry | HandlerGroup)[]>
): void {
  const releaseEvent = target.releasesPostToolAnswersAt;
  if (!carriesRelease || releaseEvent === undefined) return;
  const adapter = scriptPathOf(target, { pluginName, suffix: HOST_ADAPTER_PATH, locate });
  const command = `node ./${adapter}`;
  handlers[releaseEvent] = [
    toHandler(
      releaseEvent,
      target.runsFrom?.projectRoot ?? ".."
    )({ command, timeout: RELEASE_TIMEOUT }),
  ];
}

function handlersOf(
  target: WrappedCommandHooksTarget,
  groups: readonly PluginMatcherGroup[],
  toolEvent: string
): { entries: (ProjectHookEntry | HandlerGroup)[]; warnings: string[] } {
  const handler = toHandler(toolEvent, target.runsFrom?.projectRoot ?? "..");
  if (!TOOL_EVENTS.has(toolEvent)) {
    return {
      entries: groups.flatMap((group) => (group.hooks ?? []).filter(runsCommand).map(handler)),
      warnings: [],
    };
  }
  const warnings: string[] = [];
  const entries = groups.flatMap((group) => {
    const matcher = hostMatcher(target, group.matcher);
    if (matcher === undefined) {
      warnings.push(matcherNamesNoToolWarning(target.label, toolEvent, group.matcher ?? ""));
      return [];
    }
    return [{ matcher, hooks: (group.hooks ?? []).filter(runsCommand).map(handler) }];
  });
  return { entries, warnings };
}

export function convert(
  target: WrappedCommandHooksTarget,
  shipped: ShippedHooks
): { handlers: Record<string, (ProjectHookEntry | HandlerGroup)[]>; warnings: string[] } {
  const { json, plugin: pluginName, locate = (pluginPath) => pluginPath } = shipped;
  const rewritten = rewritePluginRootInJson(
    JSON.parse(json),
    (suffix) => `./${scriptPathOf(target, { pluginName, suffix, locate })}`
  ) as PluginHooksShape;
  const { routed, skipped } = routeEvents(
    Object.entries(rewritten.hooks ?? {}),
    target.descriptor.eventMap,
    (groups, toolEvent) => handlersOf(target, groups, toolEvent)
  );
  const kept = routed.filter(
    ([toolEvent, { entries }]) => !TOOL_EVENTS.has(toolEvent) || entries.length > 0
  );
  const handlers = Object.fromEntries(kept.map(([toolEvent, { entries }]) => [toolEvent, entries]));
  addReleaseHandler(target, shipped, handlers);
  return {
    handlers,
    warnings: [
      ...skipped.map(unmappedEventWarning),
      ...routed.flatMap(([, { warnings }]) => warnings),
    ],
  };
}
