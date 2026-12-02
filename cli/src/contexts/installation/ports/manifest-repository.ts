import type { Manifest } from "../domain/manifest.js";

export interface ManifestRepository {
  /** So a diagnostic can name the file it failed to read. */
  readonly path: string;
  /** Null when there is no manifest; one that cannot be had is refused by name, by `ManifestUnavailableError`, `ManifestUnreadableError` or the version error. */
  load(): Promise<Manifest | null>;
  save(manifest: Manifest): Promise<void>;
  /** Removes the manifest and the records kept beside it. */
  delete(): Promise<void>;
}
