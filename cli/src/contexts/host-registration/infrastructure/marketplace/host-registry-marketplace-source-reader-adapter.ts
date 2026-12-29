import type { NativeMarketplaceSource } from "../../domain/record/native-marketplace-source.js";
import type { NativeMarketplaceSourceReading } from "../../domain/record/native-marketplace-source-reading.js";
import type { HostMarketplaceRegistry } from "../../ports/host-marketplace-registry.js";
import type { HostMarketplaceSources } from "../../ports/host-marketplace-sources.js";

export class HostRegistryMarketplaceSourceReaderAdapter implements HostMarketplaceSources {
  constructor(private readonly hostReader: HostMarketplaceRegistry) {}

  async read(_projectRoot: string): Promise<NativeMarketplaceSourceReading> {
    const reading = await this.hostReader.read();
    if (reading.entries !== undefined)
      return {
        location: reading.location,
        entries: new Map(
          [...reading.entries].map(([name, source]): [string, NativeMarketplaceSource] => {
            const git = reading.gitSources?.get(name);
            return [
              name,
              git === undefined
                ? { kind: "registry", source }
                : {
                    kind: "git",
                    source: git.url,
                    ...(git.ref === undefined ? {} : { ref: git.ref }),
                  },
            ];
          })
        ),
      };
    if (reading.absent === true) return { location: reading.location, entries: new Map() };
    return {
      location: reading.location,
      unreadable: reading.unreadable ?? "Host marketplace registry is unreadable",
    };
  }
}
