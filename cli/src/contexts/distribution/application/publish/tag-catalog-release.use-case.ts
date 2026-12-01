import { join, resolve } from "node:path";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import type { PluginCatalogEntry } from "../../contract/catalog.js";
import {
  CatalogTagConflictError,
  PluginVersionMissingError,
  UntaggedStableTipError,
} from "../../contract/distribution.error.js";
import {
  type CatalogFormat,
  parseBuiltCatalog,
} from "../../domain/catalog-parsers/built-catalog.js";
import { releaseTagName, stableBranchName } from "../../domain/publish/catalog-refs.js";
import { assertHostedCatalogName } from "../../domain/publish/hosted-catalog-name.js";
import { pluginVersionOf } from "../../domain/publish/plugin-manifest-version.js";
import { tagDecision } from "../../domain/publish/publication-decision.js";
import type { CatalogRemote } from "../../ports/publish/catalog-remote.js";
import type { CatalogSession } from "../../ports/publish/catalog-session.js";

export interface TagCatalogReleaseRequest {
  readonly remote: string;
  /** The id of the tool: it names the tag family and the stable branch of its catalog. */
  readonly tool: string;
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
  readonly outcome: "tagged" | "already-tagged";
  readonly plugins: readonly PublishedPlugin[];
}

/** Publishes a built catalog under the immutable tag of its version, and leaves the stable branch where it is. */
export class TagCatalogRelease {
  constructor(
    private readonly fs: FileReader,
    private readonly remote: CatalogRemote
  ) {}

  async execute(request: TagCatalogReleaseRequest): Promise<TagCatalogReleaseResult> {
    const tag = releaseTagName(request.tool, request.version);
    const catalog = parseBuiltCatalog(
      await this.fs.readFile(join(request.catalogDir, request.catalogFile)),
      request.catalogFormat
    );
    assertHostedCatalogName(catalog.name);
    const plugins = await Promise.all(
      catalog.plugins.map((plugin) => this.versionOf(request, plugin))
    );
    return this.remote.session(request.remote, async (session) => ({
      outcome: await this.publish(session, request, tag),
      plugins,
    }));
  }

  private async publish(
    session: CatalogSession,
    request: TagCatalogReleaseRequest,
    tag: string
  ): Promise<TagCatalogReleaseResult["outcome"]> {
    const { tool, version } = request;
    const branch = stableBranchName(tool);
    const refs = await session.readRefs({ branch, tag });
    const stage = { dir: request.catalogDir, message: `Publish ${tool} ${version}` };
    const probe = await session.stageTree(stage);
    const decision = tagDecision({ tool, refs, tree: probe.tree, version });
    switch (decision.kind) {
      case "already-tagged":
        return "already-tagged";
      case "conflict":
        throw new CatalogTagConflictError(tag);
      case "untagged-tip":
        throw new UntaggedStableTipError(branch);
      case "tag": {
        const staged =
          decision.parent === undefined
            ? probe
            : await session.stageTree({ ...stage, parent: decision.parent });
        await session.pushRef({ commit: staged.commit, ref: `refs/tags/${tag}`, mode: "create" });
        return "tagged";
      }
    }
  }

  /** A plugin the catalog does not hold in its own directory has no manifest here to read. */
  private async versionOf(
    request: TagCatalogReleaseRequest,
    plugin: PluginCatalogEntry
  ): Promise<PublishedPlugin> {
    if (plugin.source.kind !== "local") throw new PluginVersionMissingError(plugin.name);
    const manifest = join(
      resolve(request.catalogDir, plugin.source.path),
      request.pluginManifestFile
    );
    const version = pluginVersionOf(await this.fs.readFileIfReadable(manifest));
    if (version === undefined) throw new PluginVersionMissingError(plugin.name);
    return { plugin: plugin.name, version };
  }
}
