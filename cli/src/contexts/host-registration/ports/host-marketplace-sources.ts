import type { NativeMarketplaceSourceReading } from "../domain/record/native-marketplace-source-reading.js";

export interface HostMarketplaceSources {
  /** Never rejects: a failure is typed as `unreadable` on the reading. */
  read(projectRoot: string): Promise<NativeMarketplaceSourceReading>;
}

export interface HostMarketplaceGitRefsReading {
  readonly location: string;
  /** Absent when the file cannot be read; only a missing file answers an empty map. */
  readonly refs?: ReadonlyMap<string, string>;
  readonly unreadable?: string;
}

/** The ref each Git catalog was added at, by name, where a host keeps it outside its list. */
export interface HostMarketplaceGitRefs {
  /** Never rejects: a failure is typed as `unreadable` on the reading. */
  read(): Promise<HostMarketplaceGitRefsReading>;
}
