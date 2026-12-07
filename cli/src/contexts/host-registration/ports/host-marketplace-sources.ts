import type { NativeMarketplaceSourceReading } from "../domain/record/native-marketplace-source-reading.js";

export interface HostMarketplaceSources {
  /** Never rejects: a failure is typed as `unreadable` on the reading. */
  read(projectRoot: string): Promise<NativeMarketplaceSourceReading>;
}

/** The ref each Git catalog was added at, by name, where a host keeps it outside its list. */
export interface HostMarketplaceGitRefs {
  /** Never rejects: an unreadable file answers no ref, which proves no pin. */
  read(): Promise<ReadonlyMap<string, string>>;
}
