import type { HostPluginRegistryReading } from "../domain/reading/plugin-registry-reading.js";

export interface HostPluginRegistry {
  /** A reader with no project binding ignores `projectRoot` and says so. */
  /** Never rejects: a failure is typed as `unreadable` on the reading. */
  read(projectRoot: string): Promise<HostPluginRegistryReading>;
}
