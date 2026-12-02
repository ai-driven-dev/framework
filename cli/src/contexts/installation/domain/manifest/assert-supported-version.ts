import { AIDD_DIR } from "../../../../shared/domain/layout/aidd-layout.js";
import type { Scope } from "../../../../shared/domain/scope.js";
import { UnsupportedManifestVersionError } from "../../contract/installation.error.js";
import { MANIFEST_VERSION } from "../manifest-serialization.js";
import { MANIFEST_FILENAME } from "../project-layout.js";
import { V8_MANIFEST_VERSION } from "./v8-manifest.js";

// Named in the refusal so a person can act without hunting for the path; a user-scope manifest passes its own context.
const MANIFEST_PATH_HINT = `${AIDD_DIR}/${MANIFEST_FILENAME}`;
export const DEFAULT_MANIFEST_CONTEXT: ManifestFileContext = {
  path: MANIFEST_PATH_HINT,
  location: "in this project",
  scope: "project",
};

/** `UserManifestRepositoryAdapter` passes its own, so a `--scope user` refusal never names the project's path. */
export interface ManifestFileContext {
  readonly path: string;
  readonly location: string;
  readonly scope: Scope;
}

// Too new means this CLI is behind, so `aidd update` answers. Too old has none: no published CLI wrote v7's mandatory per-plugin `scope`, and every write path refuses an old document, so deleting it is the only correction.
export function assertSupportedManifestVersion(
  raw: Record<string, unknown>,
  context: ManifestFileContext
): void {
  const version = raw.version;
  if (version === MANIFEST_VERSION) return;
  // 5.2.2's own reader accepts exactly version 6 (measured), so its `clean --force` can still run before the manifest naming what it registered is gone; it refuses v7, so naming it there would be a false remedy.
  if (typeof version === "number" && version > MANIFEST_VERSION) {
    throw new UnsupportedManifestVersionError(
      `manifest version ${version} was written by a newer CLI than this one.`
    );
  }
  const remedy =
    version === 6
      ? "5.2.2, a published CLI, wrote this version. Before deleting it, run " +
        "`npx @ai-driven-dev/cli@5.2.2 clean --force` in this project so it unregisters " +
        "what it registered and clears its own cache — once the manifest naming those " +
        "is gone, nothing can drive that anymore. Then delete"
      : "No published CLI can write this version: delete";
  throw new UnsupportedManifestVersionError(
    `manifest version ${String(version)} predates version ${V8_MANIFEST_VERSION}, the oldest one this CLI reads. ` +
      `${remedy} ${context.path} ${context.location}`,
    context.scope
  );
}
