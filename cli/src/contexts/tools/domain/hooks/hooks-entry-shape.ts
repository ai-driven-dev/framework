import type { ConvertHooks } from "../../../../shared/domain/materialization/build-contract.js";
import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";
import {
  matcherGroupsByEvent,
  matcherNames,
  type PluginMatcherGroup,
} from "./plugin-hooks-shape.js";

export type Entry = Record<string, unknown>;

/** A field a flat entry can carry, each read from the plugin's item or its matcher group. */
export type FlatHookField = "type" | "command" | "matcher" | "timeout";

/** How a tool's hooks file holds a plugin's entries. */
export interface HooksFileFormat {
  /** Keys the file holds beside `hooks`, written where the file has none of its own. */
  readonly wrapper: Readonly<Record<string, number>>;
  readonly entries:
    | {
        readonly shape: "matchers";
        readonly itemsKept: "all" | "commands";
        /** The host's own tools a plugin matcher's tool also names, by lowercase plugin name. */
        readonly toolAliases?: ReadonlyMap<string, readonly string[]>;
      }
    | { readonly shape: "flat"; readonly fieldsKept: readonly FlatHookField[] };
}

/** A group with no hooks list runs nothing: kept as shipped if items stay whole, else skipped. */
export function shapeEntries(
  groups: readonly PluginMatcherGroup[],
  format: HooksFileFormat
): Entry[] {
  const { entries } = format;
  const listed = groups.filter((group) => Array.isArray(group.hooks));
  const commands = (group: PluginMatcherGroup) =>
    group.hooks.filter((item) => typeof item.command === "string");
  if (entries.shape === "flat") {
    return listed.flatMap((group) =>
      commands(group).map((item) => flatEntry(item, group.matcher, entries.fieldsKept))
    );
  }
  if (entries.itemsKept === "all") return [...groups];
  return listed.map((group) => ({
    matcher: aliased(group.matcher, entries.toolAliases),
    hooks: commands(group).map((item) => ({ ...item, type: item.type ?? "command" })),
  }));
}

type ToolAliases = ReadonlyMap<string, readonly string[]> | undefined;

/** The matcher with each host tool its names alias appended once, the plugin's names kept first. */
function aliased(matcher: string | undefined, aliases: ToolAliases): string | undefined {
  if (!matcher) return matcher;
  const names = matcherNames(matcher);
  const added = names
    .flatMap((name) => aliases?.get(name) ?? [])
    .filter((alias) => !names.includes(alias));
  return [matcher, ...new Set(added)].join("|");
}

/** A plugin's own hooks file as a tool reads it: each matcher names the host tools its names alias. */
export function aliasedHooksFile(format: HooksFileFormat | undefined): ConvertHooks | undefined {
  const aliases = format?.entries.shape === "matchers" ? format.entries.toolAliases : undefined;
  if (aliases === undefined) return undefined;
  // Every JSON file of the plugin's hooks folder comes through here: one no alias widens keeps its bytes.
  return (json) => {
    const file = asPlainObject(JSON.parse(json));
    const events = matcherGroupsByEvent(file?.hooks);
    const widens = events.some(([, groups]) =>
      groups.some((group) => aliased(group.matcher, aliases) !== group.matcher)
    );
    if (!widens) return { content: json, warnings: [] };
    const hooks = Object.fromEntries(
      events.map(([event, groups]) => [
        event,
        groups.map((group) => ({ ...group, matcher: aliased(group.matcher, aliases) })),
      ])
    );
    return { content: `${JSON.stringify({ ...file, hooks }, null, 2)}\n`, warnings: [] };
  };
}

function flatEntry(
  item: PluginMatcherGroup["hooks"][number],
  matcher: string | undefined,
  fields: readonly FlatHookField[]
): Entry {
  const value: Record<FlatHookField, unknown> = {
    type: item.type ?? "command",
    command: item.command,
    matcher: matcher === "" ? undefined : matcher,
    timeout: typeof item.timeout === "number" ? item.timeout : undefined,
  };
  // An absent field is left out when the file is serialized.
  return Object.fromEntries(fields.map((field) => [field, value[field]]));
}
