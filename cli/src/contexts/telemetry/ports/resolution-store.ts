import type { RepositoryResolution } from "../domain/repository-resolution.js";

export interface ResolutionStore {
  load(): Promise<Map<string, RepositoryResolution>>;
  save(resolutions: ReadonlyMap<string, RepositoryResolution>): Promise<void>;
}
