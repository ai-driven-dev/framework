import {
  CATALOG_VARIANT,
  type CatalogVariant,
} from "../../../contexts/distribution/contract/marketplace.js";
import type { UnattendedGitCatalog } from "../../../contexts/host-registration/contract/native-registration-spec.js";
import { gitCatalogShapeOf } from "../../../contexts/host-registration/contract/verify/git-catalog-shape.js";
import type { CatalogFormat } from "../../../shared/domain/plugin/catalog-format.js";

/** Where a tool's build puts its catalog and plugin manifests, and how it writes the catalog. */
export interface HostedCatalog {
  readonly file: string;
  readonly pluginManifestFile: string;
  readonly format: CatalogFormat;
  /** The catalog variant the tool hosts beside its default, pinning the models of `provider`; absent where it has none. */
  readonly variant?: { readonly provider: string };
}

/** What a tool answers about the catalog its host adds from Git. */
export interface HostedCatalogProfile {
  nativeActivation():
    | { cliShape(): { readonly unattendedGitCatalog?: UnattendedGitCatalog } }
    | undefined;
  agentModels(): { hostedVariant(): string | undefined } | null;
  distributionPaths(kind: "manifest" | "marketplace"): readonly string[];
}

/** The catalog a tool hosts, or nothing when its host cannot add one from Git with no login. A tool
 * that can builds a marketplace and probes both paths: the profile conformance suite holds it. */
export function hostedCatalogOf(profile: HostedCatalogProfile): HostedCatalog | undefined {
  const shape = profile.nativeActivation()?.cliShape();
  const git = shape === undefined ? undefined : gitCatalogShapeOf(shape)?.unattendedGitCatalog;
  if (git === undefined) return undefined;
  const [file = ""] = profile.distributionPaths("marketplace");
  const [pluginManifestFile = ""] = profile.distributionPaths("manifest");
  const provider = profile.agentModels()?.hostedVariant();
  return {
    file,
    pluginManifestFile,
    format: git.catalogFormat,
    ...(provider === undefined ? {} : { variant: { provider } }),
  };
}

/** The channel a catalog is served on beside the default one: its variant's name, or nothing. */
export function channelOf({ variant }: Pick<HostedCatalog, "variant">): {
  variant?: CatalogVariant;
} {
  return variant === undefined ? {} : { variant: CATALOG_VARIANT };
}
