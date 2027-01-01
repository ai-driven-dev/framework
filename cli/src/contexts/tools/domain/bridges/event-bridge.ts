import type { FlatHooksLoaderEntry } from "../../../../shared/domain/materialization/flat-paths.js";
import { declareHooks } from "../formats/hooks/declaration.js";
import type { HookEventRoute, HooksDescriptor } from "../formats/hooks/descriptor.js";
import type { GeneratedBridge } from "../formats/hooks/flat-routes.js";
import { matcherNames } from "../hooks/plugin-hooks-shape.js";
import {
  BRIDGE_EVENTS,
  type BridgeEvent,
  type BridgeHookTable,
  parseHooksJsonForBridge,
  replaysNothing,
} from "./bridge-hook-table.js";
import { generateBridgeRuntime, HEADER } from "./bridge-runtime.js";

export const BRIDGE_RUNTIME_FILE = "aidd-bridge.js";

/** A host whose loader reads no hooks file: how its modules are named, logged and written. */
export interface BridgeHost {
  readonly identifierSuffix: string;
  /** How the host is named in what its modules log. */
  readonly label: string;
  /** The native event each replayed event runs on, named in every plugin's module. */
  readonly natives: BridgeNativeEvents;
  /** The runtime's host part: the functions a plugin's module hands its hooks to. */
  readonly serverSource: string;
  render(parts: BridgeParts): string;
}

/** A plugin's bridge identifier: its PascalCase name and the suffix the host gives its modules. */
function bridgeIdentifier(plugin: string, suffix: string): string {
  return `${pascalCasePluginName(plugin)}${suffix}`;
}

/** One line per event the plugin declares, under the native event that runs it. */
function callTable(table: BridgeHookTable, natives: BridgeNativeEvents): string {
  return BRIDGE_EVENTS.flatMap((event, index) => {
    const calls = table
      .callsOf(event)
      .map(({ matcher, ...call }) =>
        matcher === undefined ? call : { ...call, tools: [...new Set(matcherNames(matcher))] }
      );
    if (calls.length === 0) return [];
    return [`    // ${natives[index]}`, `    ${event}: ${JSON.stringify(calls)},`];
  }).join("\n");
}

/** The pieces of a plugin's module; a host adds its imports and export. */
export interface BridgeParts {
  readonly identifier: string;
  /** The line that opens every generated module, before a host's own words on it. */
  readonly header: string;
  /** The descriptor's `id`, already a JSON string literal. */
  readonly descriptorId: string;
  /** The import of the runtime and the plugin's call to it, which binds `bridgeHooks`. */
  readonly body: string;
}

export function hostBridge(host: BridgeHost) {
  return {
    generate: (rawHooksJson: string, plugin: string, hookLimitMs?: number): GeneratedBridge =>
      generateBridge(host, rawHooksJson, { plugin, hookLimitMs }),
    runtime: (): string => generateBridgeRuntime(host),
  };
}

/** A plugin's raw hooks.json for one host, written with that host's template. */
function generateBridge(
  host: BridgeHost,
  rawHooksJson: string,
  { plugin, hookLimitMs }: { plugin: string; hookLimitMs?: number }
): GeneratedBridge {
  const table = parseHooksJsonForBridge(rawHooksJson);
  if (replaysNothing(table)) return { content: null, unrelayed: table.unrelayed };
  const limit = hookLimitMs === undefined ? "" : `\n  hookLimitMs: ${hookLimitMs},`;
  return {
    unrelayed: table.unrelayed,
    content: host.render({
      identifier: bridgeIdentifier(plugin, host.identifierSuffix),
      header: HEADER,
      descriptorId: JSON.stringify(`${plugin}-hooks`),
      body: `import { fileURLToPath } from "node:url";

// Each event's scripts, in order, under the ${host.label} event that runs them.
const bridgeHooks = pluginBridge({
  plugin: ${JSON.stringify(plugin)},
  hooksDir: fileURLToPath(new URL("../hooks/${plugin}/", import.meta.url)),${limit}
  calls: {
${callTable(table, host.natives)}
  },
});`,
    }),
  };
}

/** A plugin's name in PascalCase, the stem of its bridge's exported identifier. */
export function pascalCasePluginName(plugin: string): string {
  return plugin
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

/** The native event of a loader for each event a bridge replays. */
export type BridgeNativeEvents = readonly [
  sessionStart: string,
  postToolUse: string,
  stop: string,
  preToolUse: string,
  userPromptSubmit: string,
  subagentStop: string,
];

/** OpenCode's events, which Kilo, its fork, keeps. SessionStart runs on the first event naming a
 * session; `session.created` marks a new one. */
export const BRIDGE_NATIVES: BridgeNativeEvents = [
  "session.created",
  "tool.execute.after",
  "session.idle",
  "tool.execute.before",
  "chat.message",
  "tool.execute.after",
];

/** A record of `BridgeEvent`, so an event missing here does not compile. */
function bridgedEvents([
  sessionStart,
  postToolUse,
  stop,
  preToolUse,
  userPromptSubmit,
  subagentStop,
]: BridgeNativeEvents): Record<BridgeEvent, HookEventRoute> {
  const bridged = (native: string): HookEventRoute => ({ natives: [native], relay: "bridge" });
  return {
    SessionStart: bridged(sessionStart),
    PostToolUse: bridged(postToolUse),
    Stop: bridged(stop),
    PreToolUse: bridged(preToolUse),
    UserPromptSubmit: bridged(userPromptSubmit),
    SubagentStop: bridged(subagentStop),
  };
}

export function declareBridgeHooks<
  const L extends {
    /** The loader's module for a plugin, beside which its generated bridge is written. */
    readonly loaderEntry: FlatHooksLoaderEntry;
    readonly bridgeRuntimes?: HooksDescriptor["bridgeRuntimes"];
  },
>(
  { toolId, directory, adapter }: { toolId: string; directory: string; adapter: string },
  natives: BridgeNativeEvents,
  { loaderEntry, ...rest }: L
) {
  return declareHooks(
    { toolId, directory, adapter },
    {
      ...rest,
      flat: { scriptsDir: `${directory}hooks/`, loaderEntry },
      events: bridgedEvents(natives),
    }
  );
}
