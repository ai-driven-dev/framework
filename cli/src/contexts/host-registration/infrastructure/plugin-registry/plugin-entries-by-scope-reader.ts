import { realpath } from "node:fs/promises";
import type { Scope } from "../../../../shared/domain/scope.js";
import type {
  HostPluginRegistryEntry,
  HostPluginRegistryReading,
} from "../../domain/reading/plugin-registry-reading.js";
import type { HostPluginRegistry } from "../../ports/host-plugin-registry.js";
import { readPluginRegistryFile } from "./plugin-registry-file.js";

/** An entry installed at a project scope also carries `projectPath`, which tells one project's ref from a machine-wide one. */
export class PluginEntriesByScopeReader implements HostPluginRegistry {
  constructor(private readonly path: string) {}

  read(projectRoot: string): Promise<HostPluginRegistryReading> {
    return readPluginRegistryFile(this.path, async (content) => {
      const plugins: unknown = Object(JSON.parse(content)).plugins;
      if (typeof plugins !== "object" || plugins === null)
        return { location: this.path, unreadable: "no `plugins` object" };
      const refs = new Map<string, HostPluginRegistryEntry>();
      const here = await resolvedPath(projectRoot);
      for (const [ref, entries] of Object.entries(plugins)) {
        const scope = await scopeForProject(entries, here);
        if (scope !== null) refs.set(ref, { enabled: true, scope });
      }
      return { location: this.path, refs };
    });
  }
}

interface ScopedEntry {
  readonly scope?: string;
  readonly projectPath?: string;
}

/** A user-scope entry wins over a project-path match whatever the array's order; an entry with neither is ignored, not guessed. */
async function scopeForProject(
  entries: readonly ScopedEntry[],
  projectRoot: string
): Promise<Scope | null> {
  if (!Array.isArray(entries)) return null;
  if (entries.some((entry) => entry.scope === "user")) return "user";
  for (const entry of entries) {
    if (entry.projectPath === undefined) continue;
    if ((await resolvedPath(entry.projectPath)) === projectRoot) return "project";
  }
  return null;
}

/** Both sides go through `realpath` (on macOS `/var` is a symlink to `/private/var`); an unresolvable path falls back to itself so a stale entry fails to match. */
export async function resolvedPath(path: string): Promise<string> {
  try {
    return await realpath(path);
  } catch {
    return path;
  }
}
