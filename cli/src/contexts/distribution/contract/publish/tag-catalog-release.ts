import type { GitRedirect } from "../../../../shared/domain/git/git-redirect.js";
import type { CatalogFormat } from "../../../../shared/domain/plugin/catalog-format.js";
import type { CatalogVariant } from "../marketplace.js";

export interface TagCatalogReleaseRequest {
  readonly remote: string;
  /** A remote read as another one, so a rehearsal never reaches the real one. */
  readonly redirect?: GitRedirect;
  /** The id of the tool: it names the tag family and the stable branch of its catalog. */
  readonly tool: string;
  /** The hosted model variant of the tool's catalog, served on a branch and tag family of its own. */
  readonly variant?: CatalogVariant;
  readonly version: string;
  /** The built catalog of the tool. */
  readonly catalogDir: string;
  /** The catalog file and the manifest inside each plugin directory, relative as the tool's profile gives them. */
  readonly catalogFile: string;
  /** How the tool writes the plugins of that file. */
  readonly catalogFormat: CatalogFormat;
  readonly pluginManifestFile: string;
}

/** A plugin of the tagged catalog and the version a host must install it at. */
export interface PublishedPlugin {
  readonly plugin: string;
  readonly version: string;
}

export interface TagCatalogReleaseResult {
  /** The tag the release is served on: what a host is asked to install from. */
  readonly tag: string;
  readonly plugins: readonly PublishedPlugin[];
}
