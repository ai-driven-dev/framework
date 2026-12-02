import type { Scope } from "../../../../shared/domain/scope.js";

// Branding keeps three `ReadonlyMap<string, string>` fields from being assigned to one another; the brand is a phantom property, so a plain map built elsewhere is still accepted at the factories.
declare const mapBrand: unique symbol;
type BrandedMap<Name extends string> = ReadonlyMap<string, string> & {
  readonly [mapBrand]: Name;
};

/** relativePath → MD5 hash of the installed file's content. */
export type PathHashMap = BrandedMap<"PathHashMap">;
/** installed relativePath → plugin component path (e.g. rules/01-standards/naming.md). */
export type ComponentPathMap = BrandedMap<"ComponentPathMap">;
/** MCP server name → MD5 hash of the contributed server JSON (OpenCode merge tracking). */
export type McpDigestMap = BrandedMap<"McpDigestMap">;

/** Exact merged Cursor hook commands and copied project scripts recorded at install. */
export interface ProjectHooksProvenance {
  entries: readonly { event: string; command: string; digest: string }[];
  scripts: ReadonlyMap<string, string>;
}

export interface ProjectHooksEntryData {
  entries: { event: string; command: string; digest: string }[];
  scripts: Record<string, string>;
}

export function asPathHashMap(m: ReadonlyMap<string, string>): PathHashMap {
  return m as PathHashMap;
}

export function asComponentPathMap(m: ReadonlyMap<string, string>): ComponentPathMap {
  return m as ComponentPathMap;
}

export function asMcpDigestMap(m: ReadonlyMap<string, string>): McpDigestMap {
  return m as McpDigestMap;
}

export interface PluginEntryData {
  name: string;
  source: Record<string, unknown>;
  version: string;
  strict: boolean;
  files: Record<string, string>;
  /** Mandatory: a default would guess exactly what this field exists to stop guessing. */
  scope: Scope;
  componentPaths?: Record<string, string>;
  mcpEntries?: Record<string, string>;
  projectHooks?: ProjectHooksEntryData;
  marketplace?: string;
}
