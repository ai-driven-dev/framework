import type { HostMarketplaceRegistryReading } from "../../../../src/contexts/host-registration/domain/reading/marketplace-registry-reading.js";
import type { HostMarketplaceRegistry } from "../../../../src/contexts/host-registration/ports/host-marketplace-registry.js";

/** Each `read()` consumes the next queued reading; the last repeats. */
export class FakeHostMarketplaceRegistry implements HostMarketplaceRegistry {
  private readonly queue: HostMarketplaceRegistryReading[];
  reads = 0;

  constructor(...readings: readonly HostMarketplaceRegistryReading[]) {
    if (readings.length === 0) {
      throw new Error("FakeHostMarketplaceRegistry needs at least one reading");
    }
    this.queue = [...readings];
  }

  async read(): Promise<HostMarketplaceRegistryReading> {
    this.reads += 1;
    return this.queue.length > 1
      ? (this.queue.shift() as HostMarketplaceRegistryReading)
      : this.queue[0];
  }
}
