import {
  escapeRegExp,
  SOURCE_PLUGIN_ROOT_TOKEN,
} from "../../../../shared/domain/materialization/plugin-root-path-rewrite.js";
import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";

/**
 * The hooks source a plugin ships: matcher groups of commands keyed by event name. Each tool's
 * own hooks format reads it, so the shape lives here and the formats live in their profiles.
 */

export type PluginHookItem = { type?: string; command?: string; [key: string]: unknown };
export type PluginMatcherGroup = { matcher?: string; hooks: PluginHookItem[] };
export type PluginHooksShape = { hooks?: Record<string, PluginMatcherGroup[]> };

function isGroup(value: unknown): value is PluginMatcherGroup {
  const group = asPlainObject(value);
  return group !== null && Array.isArray(group.hooks);
}

/** A plugin's hooks by event; an event whose groups are not groups of hooks is none. */
export function matcherGroupsByEvent(hooks: unknown): [string, PluginMatcherGroup[]][] {
  return Object.entries(asPlainObject(hooks) ?? {}).flatMap(([event, groups]) =>
    Array.isArray(groups) && groups.every(isGroup) ? [[event, groups]] : []
  );
}

/** A command a generated bridge replays: the script under `hooks/`, its arguments, its group's
 * matcher, and the Claude Code `if` permission rule that filters it. */
export interface BridgeHookCall {
  readonly script: string;
  readonly args: readonly string[];
  readonly matcher?: string;
  readonly if?: string;
}

// Only `node <plugin root>/hooks/<rel> [args...]` can be replayed, the path quoted (a plugin root
// may hold a space) or bare; any other shape is one only Claude Code's own settings run, and is
// dropped rather than guessed at.
const BRIDGED_COMMAND = new RegExp(
  `^node\\s+("?)${escapeRegExp(SOURCE_PLUGIN_ROOT_TOKEN)}/hooks/([^\\s"]+)\\1(.*)$`
);

function bridgedCall({ command, if: rule }: PluginHookItem): BridgeHookCall | null {
  if (typeof command !== "string") return null;
  const match = BRIDGED_COMMAND.exec(command.trim());
  if (match === null) return null;
  const [, , script, rest] = match;
  const args = rest.length === 0 ? [] : rest.trim().split(/\s+/);
  return typeof rule === "string" ? { script, args, if: rule } : { script, args };
}

// A host that offers `apply_patch` writes files through it instead of `edit` and `write`; a
// matcher naming either names it too, as Codex documents for its own `apply_patch`.
const FILE_WRITE_TOOLS = new Set(["edit", "write"]);
const PATCH_TOOL = "apply_patch";

export function matcherNames(matcher: string): readonly string[] {
  return matcher.split("|").map((name) => name.toLowerCase());
}

function bridgedMatcher(matcher: string): string {
  const names = matcherNames(matcher);
  const writes = names.some((name) => FILE_WRITE_TOOLS.has(name));
  return writes && !names.includes(PATCH_TOOL) ? `${matcher}|${PATCH_TOOL}` : matcher;
}

/** Every command of an event's groups a bridge can replay, in order. */
export function bridgeHookCalls(
  groups: readonly PluginMatcherGroup[] | undefined
): readonly BridgeHookCall[] {
  return (groups ?? []).flatMap((group) =>
    (group.hooks ?? []).flatMap((hook) => {
      const call = bridgedCall(hook);
      if (call === null) return [];
      return [group.matcher ? { ...call, matcher: bridgedMatcher(group.matcher) } : call];
    })
  );
}
