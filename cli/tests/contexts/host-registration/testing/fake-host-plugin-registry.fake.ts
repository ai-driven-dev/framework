import type { HostPluginRegistryReading } from "../../../../src/contexts/host-registration/domain/reading/plugin-registry-reading.js";
import type { HostPluginRegistry } from "../../../../src/contexts/host-registration/ports/host-plugin-registry.js";

/** Its answer is fixed at construction, never a real file or binary. */
export class FakeHostPluginRegistry implements HostPluginRegistry {
  constructor(private readonly reading: HostPluginRegistryReading) {}

  async read(): Promise<HostPluginRegistryReading> {
    return this.reading;
  }
}
