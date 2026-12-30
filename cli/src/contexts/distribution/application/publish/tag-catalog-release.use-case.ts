import { join, resolve } from "node:path";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import type { PluginCatalogEntry } from "../../contract/catalog.js";
import {
  CatalogTagConflictError,
  PluginVersionMissingError,
  UntaggedStableTipError,
} from "../../contract/distribution.error.js";
import type {
  PublishedPlugin,
  TagCatalogReleaseRequest,
  TagCatalogReleaseResult,
} from "../../contract/publish/tag-catalog-release.js";
import { parseBuiltCatalog } from "../../domain/catalog-parsers/built-catalog.js";
import { catalogChannel, releaseTagName } from "../../domain/publish/catalog-refs.js";
import { assertHostedCatalogName } from "../../domain/publish/hosted-catalog-name.js";
import { pluginVersionOf } from "../../domain/publish/plugin-manifest-version.js";
import { tagDecision } from "../../domain/publish/publication-decision.js";
import type { CatalogRemote } from "../../ports/publish/catalog-remote.js";
import type { CatalogSession } from "../../ports/publish/catalog-session.js";

/** Publishes a built catalog under the immutable tag of its version, and leaves the stable branch where it is. */
export class TagCatalogRelease {
  constructor(
    private readonly fs: FileReader,
    private readonly remote: CatalogRemote
  ) {}

  async execute(request: TagCatalogReleaseRequest): Promise<TagCatalogReleaseResult> {
    const tag = releaseTagName(catalogChannel(request.tool, request.variant), request.version);
    const catalog = parseBuiltCatalog(
      await this.fs.readFile(join(request.catalogDir, request.catalogFile)),
      request.catalogFormat
    );
    assertHostedCatalogName(catalog.name);
    const plugins = await Promise.all(
      catalog.plugins.map((plugin) => this.versionOf(request, plugin))
    );
    await this.remote.session(
      request.remote,
      (session) => this.publish(session, request, tag),
      request.redirect
    );
    return { tag, plugins };
  }

  private async publish(
    session: CatalogSession,
    request: TagCatalogReleaseRequest,
    tag: string
  ): Promise<void> {
    const { version } = request;
    const channel = catalogChannel(request.tool, request.variant);
    const refs = await session.readRefs({ branch: channel, tag });
    const stage = { dir: request.catalogDir, message: `Publish ${channel} ${version}` };
    const probe = await session.stageTree(stage);
    const decision = tagDecision({ channel, refs, tree: probe.tree, version });
    switch (decision.kind) {
      case "already-tagged":
        return;
      case "conflict":
        throw new CatalogTagConflictError(tag);
      case "untagged-tip":
        throw new UntaggedStableTipError(channel);
      case "tag": {
        const staged =
          decision.parent === undefined
            ? probe
            : await session.stageTree({ ...stage, parent: decision.parent });
        await session.pushRef({ commit: staged.commit, ref: `refs/tags/${tag}`, mode: "create" });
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
