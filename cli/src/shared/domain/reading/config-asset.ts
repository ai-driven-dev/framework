export type ConfigAsset = Record<string, unknown> | readonly unknown[] | string;

export type SchemaName =
  | "plugin-manifest"
  | "marketplace"
  | "claude-marketplace"
  | "codex-marketplace"
  | "codex-plugin-manifest";
