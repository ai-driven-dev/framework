import type {
  HostPluginRegistryEntry,
  HostPluginRegistryReading,
} from "../../domain/reading/plugin-registry-reading.js";
import type { HostPluginRegistry } from "../../ports/host-plugin-registry.js";
import { readPluginRegistryFile } from "./plugin-registry-file.js";

/** Line-scanned, not parsed: the file holds nested tables and multi-line values this adapter must not understand, and `[projects."<absolute path>"]` tables a diagnostic must not pull into a terminal. */
export class TomlPluginTablesReader implements HostPluginRegistry {
  constructor(private readonly path: string) {}

  // These tables carry `enabled` and no path or scope, so the registry answers for the machine, not one project.
  read(_projectRoot: string): Promise<HostPluginRegistryReading> {
    return readPluginRegistryFile(this.path, (content) => ({
      location: this.path,
      refs: scanTomlPluginTables(content),
    }));
  }
}

const TOML_PLUGIN_HEADER = /^\[plugins\."(.+?)"\]\s*(?:#.*)?$/u;
const TOML_TABLE_HEADER = /^\[/u;
const TOML_ENABLED_LINE = /^enabled\s*=\s*(true|false)\s*(?:#.*)?$/u;
const TOML_MULTILINE_DELIMITER = /"""|'''/gu;

/** Only outside multi-line strings: a header spelled inside one would be taken for the real table. An absent `enabled` reads as enabled, since the host writes the key on every table it creates. */
function scanTomlPluginTables(content: string): ReadonlyMap<string, HostPluginRegistryEntry> {
  const refs = new Map<string, HostPluginRegistryEntry>();
  const lines = outsideMultilineStrings(content.split("\n"));
  for (const [index, line] of lines.entries()) {
    if (line === null) continue;
    const ref = TOML_PLUGIN_HEADER.exec(line.trim())?.[1];
    if (ref === undefined || refs.has(ref)) continue;
    refs.set(ref, { enabled: enabledInTableBody(lines, index + 1) });
  }
  return refs;
}

/** Lines inside a multi-line string are `null`, positions preserved so a table body still starts after its header; the opening-delimiter line is outside, being the assignment. */
function outsideMultilineStrings(lines: readonly string[]): readonly (string | null)[] {
  let inside = false;
  return lines.map((line) => {
    const wasInside = inside;
    const delimiters = line.match(TOML_MULTILINE_DELIMITER)?.length ?? 0;
    if (delimiters % 2 === 1) inside = !inside;
    return wasInside ? null : line;
  });
}

/** A `null` line neither ends the table nor answers for it; a table declaring no `enabled` defaults to enabled. */
function enabledInTableBody(lines: readonly (string | null)[], from: number): boolean {
  for (let at = from; at < lines.length; at += 1) {
    const answer = bodyLineAnswer(lines[at]);
    if (answer !== null) return answer;
  }
  return true;
}

function bodyLineAnswer(line: string | null | undefined): boolean | null {
  if (line === null || line === undefined) return null;
  const trimmed = line.trim();
  if (TOML_TABLE_HEADER.test(trimmed)) return true;
  if (trimmed === "" || trimmed.startsWith("#")) return null;
  const enabled = TOML_ENABLED_LINE.exec(trimmed);
  return enabled === null ? null : enabled[1] === "true";
}
