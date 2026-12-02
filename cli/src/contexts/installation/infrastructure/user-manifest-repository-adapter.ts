import type { ManifestFileContext } from "../domain/manifest/assert-supported-version.js";
import { userManifestPath } from "../domain/project-layout.js";
import type { ManifestRepository } from "../ports/manifest-repository.js";
import { ManifestFile, type ManifestFileDeps } from "./manifest-file-io.js";

/** `delete()` removes only `manifest.json` and its record files, never the parent: `userConfigDir()` also holds `auth.json`, `marketplaces.json` and `references.json`, so pruning it once empty (as the project adapter does with `.aidd/`) would be a live bug. */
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
