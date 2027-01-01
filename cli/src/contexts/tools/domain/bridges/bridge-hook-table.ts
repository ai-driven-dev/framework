import {
  type BridgeHookCall,
  bridgeHookCalls,
  type PluginHooksShape,
} from "../hooks/plugin-hooks-shape.js";

export const BRIDGE_EVENTS = [
  "SessionStart",
  "PostToolUse",
  "Stop",
  "PreToolUse",
  "UserPromptSubmit",
  "SubagentStop",
] as const;

export type BridgeEvent = (typeof BRIDGE_EVENTS)[number];

export interface BridgeHookTable {
  /** The calls of one replayed event, in the manifest's order. */
  readonly callsOf: (event: BridgeEvent) => readonly BridgeHookCall[];
  /** The events the manifest names that no bridge replays. */
  readonly unrelayed: readonly string[];
}

/** Keeps `${CLAUDE_PLUGIN_ROOT}`: a bridge resolves its scripts from its own `import.meta.url`. */
export function parseHooksJsonForBridge(rawHooksJson: string): BridgeHookTable {
  const parsed = JSON.parse(rawHooksJson) as PluginHooksShape;
  const hooks = parsed.hooks ?? {};
  return {
    callsOf: (event) => bridgeHookCalls(hooks[event]),
    unrelayed: Object.keys(hooks).filter((event) => !isBridgeEvent(event)),
  };
}

function isBridgeEvent(event: string): boolean {
  return BRIDGE_EVENTS.some((replayed) => replayed === event);
}

/** A bridge with nothing to spawn is not a file worth writing. */
export function replaysNothing(table: BridgeHookTable): boolean {
  return BRIDGE_EVENTS.every((event) => table.callsOf(event).length === 0);
}
