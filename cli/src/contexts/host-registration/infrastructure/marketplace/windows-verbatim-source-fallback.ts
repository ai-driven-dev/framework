import { readFileSync } from "node:fs";
import { platform } from "node:os";
import { isAbsolute } from "node:path";
import { parse } from "smol-toml";
import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";
import type { NativeMarketplaceSource } from "../../domain/record/native-marketplace-source.js";

const VERBATIM_PREFIX = "\\\\?\\";
const DRIVE_ROOT = /^[a-z]:\\/iu;

/** Codex's marketplace list looks up source metadata by root, using the paths' original spellings. */
export function windowsVerbatimSourceFallback(settingsFile: string | undefined) {
  if (settingsFile === undefined || platform() !== "win32" || !isAbsolute(settingsFile))
    return undefined;
  let marketplaces: Record<string, unknown> | null | undefined;
  return (name: string, root: string): NativeMarketplaceSource | null => {
    if (!DRIVE_ROOT.test(root)) return null;
    if (marketplaces === undefined) marketplaces = readMarketplaces(settingsFile);
    const configured = asPlainObject(marketplaces?.[name]);
    if (configured?.source_type !== "local" || configured.source !== `${VERBATIM_PREFIX}${root}`)
      return null;
    return { kind: "effective-list", root, sourceType: "local", source: root };
  };
}

function readMarketplaces(settingsFile: string): Record<string, unknown> | null {
  // biome-ignore lint/plugin: Unreadable settings cannot supply missing source evidence.
  try {
    return asPlainObject(parse(readFileSync(settingsFile, "utf8")).marketplaces);
  } catch {
    return null;
  }
}
