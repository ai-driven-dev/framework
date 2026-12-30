import {
  CATALOG_VARIANT,
  type CatalogVariant,
} from "../../../contexts/distribution/contract/marketplace.js";
import type {
  GitCatalogRefForm,
  UnattendedGitCatalog,
} from "../../../contexts/host-registration/contract/native-registration-spec.js";
import { gitCatalogShapeOf } from "../../../contexts/host-registration/contract/verify/git-catalog-shape.js";
import type { CatalogFormat } from "../../../shared/domain/plugin/catalog-format.js";

/** Where a tool's build puts its catalog and plugin manifests, and how it writes the catalog. */
export interface HostedCatalog {
  readonly file: string;
  readonly pluginManifestFile: string;
  readonly format: CatalogFormat;
  /** The host's binary and how it pins a Git catalog to a ref: what adds the catalog. */
  readonly binary: string;
  readonly ref: GitCatalogRefForm;
  /** The catalog variant the tool hosts beside its default, pinning the models of `provider`; absent where it has none. */
  readonly variant?: {
    readonly provider: string;
    readonly agentModels: readonly { readonly agents: readonly string[]; readonly model: string }[];
  };
}

/** What a tool answers about the catalog its host adds from Git. */
export interface HostedCatalogProfile {
  nativeActivation():
    | {
        hostBinary(): string;
        cliShape(): { readonly unattendedGitCatalog?: UnattendedGitCatalog };
      }
    | undefined;
  agentModels(): {
    hostedVariant(): string | undefined;
    roleModels(
      provider: string
    ): readonly { readonly roles: readonly string[]; readonly model: string }[];
  } | null;
  distributionPaths(kind: "manifest" | "marketplace"): readonly string[];
}

/** The catalog a tool hosts, or nothing when its host cannot add one from Git with no login. A tool
 * that can builds a marketplace and probes both paths: the profile conformance suite holds it. */
export function hostedCatalogOf(profile: HostedCatalogProfile): HostedCatalog | undefined {
  const activation = profile.nativeActivation();
  const shape = activation?.cliShape();
  const git = shape === undefined ? undefined : gitCatalogShapeOf(shape)?.unattendedGitCatalog;
  if (activation === undefined || git === undefined) return undefined;
  const [file = ""] = profile.distributionPaths("marketplace");
  const [pluginManifestFile = ""] = profile.distributionPaths("manifest");
  const models = profile.agentModels();
  const provider = models?.hostedVariant();
  const variant =
    models === null || provider === undefined
      ? undefined
      : {
          provider,
          agentModels: models
            .roleModels(provider)
            .map(({ roles, model }) => ({ agents: roles, model })),
        };
  return {
    file,
    pluginManifestFile,
    format: git.catalogFormat,
    binary: activation.hostBinary(),
    ref: git.ref,
    ...(variant === undefined ? {} : { variant }),
  };
}

/** The channel a catalog is served on beside the default one: its variant's name, or nothing. */
export function channelOf({ variant }: Pick<HostedCatalog, "variant">): {
  variant?: CatalogVariant;
} {
  return variant === undefined ? {} : { variant: CATALOG_VARIANT };
}
