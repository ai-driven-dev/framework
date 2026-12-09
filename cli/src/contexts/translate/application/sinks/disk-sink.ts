import { join } from "node:path";
import { invalidJsonReason } from "../../../../shared/domain/describe-error.js";
import { placedRulesGlobOf } from "../../../../shared/domain/materialization/artifact-path.js";
import {
  carriesRelease,
  SOURCE_PLUGIN_MANIFEST_RELATIVE,
} from "../../../../shared/domain/plugin/canon-paths.js";
import type { PluginDistribution } from "../../../../shared/domain/plugin/plugin-distribution.js";
import type { PluginName } from "../../../../shared/domain/plugin/plugin-name.js";
import type { SourceMarketplaceRef } from "../../../../shared/domain/plugin/source-refs.js";
import { tryParseJson } from "../../../../shared/domain/reading/json-file.js";
import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";
import { JsonParseError } from "../../../../shared/domain/shared.error.js";
import {
  MarketplaceOutDirNotEmptyError,
  OutDirNotDirectoryError,
} from "../../contract/translate.error.js";
import { translate } from "../../domain/engine.js";
import type { OutputFile } from "../../domain/output-file.js";
import { presenceOf } from "../../domain/plugin-presence.js";
import type { DiskSinkDeps } from "../../ports/disk-sink-deps.js";
import type {
  BuiltPlugin,
  DiskTarget,
  PluginTreeSink,
  PluginWritten,
} from "../../ports/plugin-tree-sink.js";
import { assertFlatDestinationFree } from "./flat-collision.js";
import { writeMarketplaceCatalog } from "./marketplace-catalog-writer.js";
import { writePluginHooks, writePluginMcp } from "./plugin-runtime-writer.js";
import { readPluginCanon } from "./plugin-source-tree-reader.js";

/** Stateless: the layout, the force flag and both directories arrive with every call. */
export class DiskSink implements PluginTreeSink {
  constructor(private readonly deps: DiskSinkDeps) {}

  /** Marketplace never wipes outDir; a non-empty outDir is refused without --force. */
  /** A build writes only the paths it produces, so anything else already in outDir survives. */
  async prepare(t: DiskTarget): Promise<void> {
    if (t.mode === "flat") {
      const exists = await this.deps.fs.fileExists(t.outDir);
      if (!exists || !(await this.deps.fs.isDirectory(t.outDir))) {
        throw new OutDirNotDirectoryError(t.outDir);
      }
      return;
    }
    if (await this.deps.fs.fileExists(t.outDir)) {
      const entries = await this.deps.fs.listDirectory(t.outDir);
      if (entries.length > 0 && !t.force) throw new MarketplaceOutDirNotEmptyError(t.outDir);
    }
    await this.deps.fs.createDirectory(t.outDir);
  }

  /** Writes one plugin's manifest, agents, skills, hooks and MCP; returns the files written. */
  async writePlugin(
    t: DiskTarget,
    pluginName: PluginName,
    pluginSrc: string
  ): Promise<PluginWritten> {
    await this.validateSourceManifest(pluginSrc);
    const plugin = { name: pluginName, src: pluginSrc };
    const canon = await readPluginCanon(this.deps.fs, plugin, this.deps.canon);
    const manifest = t.mode === "flat" ? 0 : await this.writeManifest(t, canon, pluginSrc);
    const { files, hooks, mcp, warnings } = translate(canon, {
      kind: "build",
      contract: t.contract,
      mode: t.mode,
      outDir: t.outDir,
    });
    for (const warning of warnings) this.deps.logger.warn(warning);
    for (const file of files) await this.writeBuilt(t, plugin.name, file);
    const folded =
      (await writePluginHooks(this.deps, t, {
        name: plugin.name,
        hooks,
        carriesRelease: carriesRelease(plugin.name, canon.components.hooks),
      })) + (await writePluginMcp(this.deps, t, { name: plugin.name, mcp }));
    return {
      files: manifest + files.length + folded,
      declaredMcp: mcp?.declared ?? null,
      rulesGlob: placedRulesGlobOf(
        t.contract.artifacts.rules,
        plugin.name,
        files.map((file) => file.relativePath)
      ),
    };
  }

  async finish(
    t: DiskTarget,
    sourceMarketplace: SourceMarketplaceRef,
    builtPlugins: readonly BuiltPlugin[]
  ): Promise<number> {
    return t.mode === "flat"
      ? this.deps.flat.writeConfig(t, builtPlugins)
      : writeMarketplaceCatalog(this.deps, t, { sourceMarketplace, builtPlugins });
  }

  private async validateSourceManifest(pluginSrc: string): Promise<void> {
    this.deps.schemaCheck.validate("plugin-manifest", await this.readSourceManifest(pluginSrc));
  }

  private async readSourceManifest(pluginSrc: string): Promise<unknown> {
    const path = join(pluginSrc, SOURCE_PLUGIN_MANIFEST_RELATIVE);
    const parsed = tryParseJson(await this.deps.fs.readFile(path));
    if (!parsed.ok) throw new JsonParseError(path, invalidJsonReason(parsed.error));
    return parsed.value;
  }

  /** A built file, at its place under outDir. A flat build refuses one a first build wrote. */
  private async writeBuilt(t: DiskTarget, pluginName: string, file: OutputFile): Promise<void> {
    const destPath = join(t.outDir, file.relativePath);
    if (t.mode === "flat")
      await assertFlatDestinationFree(this.deps.fs, { target: t, destPath, pluginName });
    await this.deps.fs.writeFile(destPath, file.content);
  }

  private async writeManifest(t: DiskTarget, canon: PluginDistribution, pluginSrc: string) {
    const { contract } = t;
    if (!contract.synthesizeManifest || !contract.manifestFileRelative) return 0;
    const source = asPlainObject(await this.readSourceManifest(pluginSrc)) ?? {};
    const synthesized = contract.synthesizeManifest(source, presenceOf(canon), (warning) =>
      this.deps.logger.warn(warning)
    );
    if (contract.manifestSchemaName) {
      this.deps.schemaCheck.validate(contract.manifestSchemaName, synthesized);
    }
    const dest = join(t.outDir, "plugins", canon.manifest.name, contract.manifestFileRelative);
    await this.deps.fs.writeFile(dest, `${JSON.stringify(synthesized, null, 2)}\n`);
    return 1;
  }
}
