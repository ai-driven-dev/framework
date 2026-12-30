import type { ManifestFileContext } from "../domain/manifest/assert-supported-version.js";
import { userManifestPath } from "../domain/project-layout.js";
import type { ManifestRepository } from "../ports/manifest-repository.js";
import { ManifestFile, type ManifestFileDeps } from "./manifest-file-io.js";

/** `delete()` removes the manifest and its records, never `userConfigDir()`, which others share. */
export class UserManifestRepositoryAdapter extends ManifestFile implements ManifestRepository {
  constructor(
    private readonly userConfigDir: () => string,
    deps: ManifestFileDeps
  ) {
    super(deps);
  }

  protected context(): ManifestFileContext {
    return {
      path: userManifestPath(this.userConfigDir()),
      location: "for this machine",
      scope: "user",
    };
  }
}
