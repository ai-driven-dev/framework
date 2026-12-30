import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";
import type { HostPluginRegistryReading } from "../../domain/reading/plugin-registry-reading.js";
import type { HostPluginRegistry } from "../../ports/host-plugin-registry.js";
import { tablesUnder } from "../toml-config-tables.js";
import { readPluginRegistryFile } from "./plugin-registry-file.js";

/** `[plugins."<ref>"]` tables; one without `enabled` reads as enabled, as the host writes it. */
export class TomlPluginTablesReader implements HostPluginRegistry {
  constructor(private readonly path: string) {}

  // These tables carry `enabled` and no path or scope: the registry answers for the machine.
  read(_projectRoot: string): Promise<HostPluginRegistryReading> {
    return readPluginRegistryFile(this.path, (content) => ({
      location: this.path,
      refs: new Map(
        Object.entries(tablesUnder(content, "plugins")).map(([ref, table]) => [
          ref,
          { enabled: asPlainObject(table)?.enabled !== false },
        ])
      ),
    }));
  }
}
