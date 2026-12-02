import type { HostPluginRegistryReading } from "../domain/reading/plugin-registry-reading.js";

export interface HostPluginRegistry {
  /** A reader whose host records no project binding ignores `projectRoot` and says so, rather than silently answering a narrower question. */
  /** Never rejects: a failure is typed as `unreadable` on the reading. */
  read(projectRoot: string): Promise<HostPluginRegistryReading>;
}
