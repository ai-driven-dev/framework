import type { HostPluginRegistryReading } from "../../domain/reading/plugin-registry-reading.js";
import type { HostPluginRegistry } from "../../ports/host-plugin-registry.js";
import { readPluginRegistryFile } from "./plugin-registry-file.js";

/** No project binding, so like the TOML layout it answers for the machine alone. */
export class EnabledPluginsMapReader implements HostPluginRegistry {
  constructor(private readonly path: string) {}

  read(_projectRoot: string): Promise<HostPluginRegistryReading> {
    return readPluginRegistryFile(this.path, (content) => {
      const enabled: unknown = Object(JSON.parse(content)).enabledPlugins;
      // Absent is an answer: the host writes the key on first install.
      return {
        location: this.path,
        refs: new Map(
          Object.entries(typeof enabled === "object" && enabled !== null ? enabled : {}).map(
            ([ref, on]) => [ref, { enabled: on !== false }]
          )
        ),
      };
    });
  }
}
