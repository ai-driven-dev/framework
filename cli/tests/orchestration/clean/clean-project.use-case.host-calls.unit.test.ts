import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { Marketplace } from "../../../src/contexts/distribution/domain/marketplace.js";
import type { HostActions } from "../../../src/contexts/host-registration/ports/host-actions.js";
import type { HostPluginRegistry } from "../../../src/contexts/host-registration/ports/host-plugin-registry.js";
import { UpdateGitignore } from "../../../src/contexts/installation/application/update-gitignore.use-case.js";
import type { ToolRecords } from "../../../src/contexts/installation/contract/records/scope-records.js";
import { Manifest } from "../../../src/contexts/installation/domain/manifest.js";
import { UserSourceReferencesAdapter } from "../../../src/contexts/machine-claims/infrastructure/user-source-references-adapter.js";
import type { AiToolId, ToolId } from "../../../src/shared/domain/tool.js";
import { FakeHostPluginRegistry } from "../../contexts/host-registration/testing/fake-host-plugin-registry.fake.js";
import { CapturingLogger } from "../../shared/testing/capturing-logger.fake.js";
import { FakeHostActions } from "../../shared/testing/fake-host-actions.fake.js";
import { InMemoryFileAdapter } from "../../shared/testing/in-memory-file-adapter.fake.js";
import { InMemoryManifestRepository } from "../../shared/testing/in-memory-manifest-repository.fake.js";
import { InMemoryMarketplaceRegistry } from "../../shared/testing/in-memory-marketplace-registry.fake.js";
import { mergingFiles } from "../../shared/testing/merging-files.builder.js";
import {
  atProject,
  BINARY,
  CrashingUninstallActivator,
  claudeRefOnHost,
  knownHostSourceCleaner,
  MARKETPLACE,
  PROJECT_ROOT,
  REF,
  seedClaudeNativeRegistrations,
  seedManifestWithNativeRegistrations,
  seedMarketplaceRegistry,
} from "../testing/clean-project.builder.js";
import { HOST, hostCacheRoot, hostCatalog } from "../testing/synthetic-hosts.builder.js";

const AT_PROJECT = atProject(hostCatalog());
const CleanWithKnownHostSource = knownHostSourceCleaner(hostCatalog(), HOST);

describe("clean: host calls", () => {
  describe("undoing a host's own native registration", () => {
    describe("what the host is told, word for word", () => {
      const HOME = "/fake-home";
      const CODEX_CACHE = hostCacheRoot("codex", HOME);

      function buildUseCase(deps: {
        manifest: Manifest;
        records?: ToolRecords;
        fs: InMemoryFileAdapter;
        logger: CapturingLogger;
        activators: ReadonlyMap<string, HostActions>;
        registry: InMemoryMarketplaceRegistry | undefined;
        hostPluginRegistries?: ReadonlyMap<AiToolId, HostPluginRegistry>;
      }): InstanceType<typeof CleanWithKnownHostSource> {
        return new CleanWithKnownHostSource(
          mergingFiles(deps.fs),
          new InMemoryManifestRepository(deps.manifest, PROJECT_ROOT, deps.records),
          deps.logger,
          new UpdateGitignore(deps.fs),
          deps.activators,
          deps.registry,
          undefined,
          new Map(),
          () => HOME,
          undefined,
          deps.hostPluginRegistries
        );
      }

      it("leaves a lost-alias registration and its unclaimed machine-global ref untouched", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        fs.setFile(join(CODEX_CACHE, MARKETPLACE, "leftover.json"), "{}");
        const logger = new CapturingLogger();
        const activator = new FakeHostActions({ available: true });
        const registry = new InMemoryMarketplaceRegistry();
        await registry.seed(
          PROJECT_ROOT,
          Marketplace.create({
            name: "other-mkt",
            source: { kind: "local", path: "/other/built/path" },
            scope: "project",
            addedAt: "2026-01-01T00:00:00.000Z",
          })
        );
        const useCase = buildUseCase({
          ...seedManifestWithNativeRegistrations(HOST),
          fs,
          logger,
          activators: new Map([[BINARY, activator]]),
          registry,
        });

        await useCase.execute({ ...AT_PROJECT, force: true });

        expect(activator.uninstalledPlugins).toStrictEqual([]);
        expect(activator.removedMarketplaces).toStrictEqual([]);
        expect(logger.warnMessages).toStrictEqual([
          `${HOST.codex}: '${REF}' has no canonical machine claim — left enabled for manual reconciliation; project claim detached after local clean.`,
          `${HOST.codex}: '${MARKETPLACE}' is no longer a registered marketplace here, so its scope cannot be resolved — its ${HOST.codex} registration was left in place.`,
          `${HOST.codex}: cache for '${MARKETPLACE}' left in place, its own removal was not confirmed: ${join(CODEX_CACHE, MARKETPLACE)}`,
        ]);
      });

      it("leaves a registration in place when no marketplace registry is wired in at all", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT, join(CODEX_CACHE, MARKETPLACE)]);
        const logger = new CapturingLogger();
        const activator = new FakeHostActions({ available: true });
        const useCase = buildUseCase({
          ...seedManifestWithNativeRegistrations(HOST),
          fs,
          logger,
          activators: new Map([[BINARY, activator]]),
          registry: undefined,
        });

        await useCase.execute({ ...AT_PROJECT, force: true });

        expect(activator.uninstalledPlugins).toStrictEqual([]);
        expect(activator.removedMarketplaces).toStrictEqual([]);
        expect(logger.warnMessages).toStrictEqual([
          `${HOST.codex}: '${REF}' has no canonical machine claim — left enabled for manual reconciliation; project claim detached after local clean.`,
          `${HOST.codex}: '${MARKETPLACE}' is no longer a registered marketplace here, so its scope cannot be resolved — its ${HOST.codex} registration was left in place.`,
          `${HOST.codex}: cache for '${MARKETPLACE}' left in place, its own removal was not confirmed: ${join(CODEX_CACHE, MARKETPLACE)}`,
        ]);
      });

      it("names a refused plugin uninstall by the host's own words, after trying both scopes", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        const logger = new CapturingLogger();
        const activator = new FakeHostActions({
          available: true,
          failOnUninstall: [REF],
        });
        const useCase = buildUseCase({
          ...seedClaudeNativeRegistrations(HOST),
          fs,
          logger,
          activators: new Map([[HOST.claude, activator]]),
          registry: seedMarketplaceRegistry(),
          hostPluginRegistries: claudeRefOnHost(HOST),
        });

        await useCase.execute({ ...AT_PROJECT, force: true });

        expect(activator.uninstalledPluginScopes).toStrictEqual(["project", "user"]);
        expect(logger.warnMessages).toStrictEqual([
          `${HOST.claude} plugin uninstall '${REF}' failed: plugin \`${REF}\` is not installed`,
        ]);
      });

      it("propagates an activator failure that is not the host refusing", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        const useCase = buildUseCase({
          ...seedClaudeNativeRegistrations(HOST),
          fs,
          logger: new CapturingLogger(),
          activators: new Map([[HOST.claude, new CrashingUninstallActivator()]]),
          registry: seedMarketplaceRegistry(),
          hostPluginRegistries: claudeRefOnHost(HOST, "project"),
        });

        await expect(useCase.execute({ ...AT_PROJECT, force: true })).rejects.toThrow(
          "activator crashed uninstalling a plugin"
        );
      });

      function seedSharedRegistry(): InMemoryMarketplaceRegistry {
        const registry = new InMemoryMarketplaceRegistry();
        registry.seed(
          PROJECT_ROOT,
          Marketplace.create({
            name: MARKETPLACE,
            source: { kind: "local", path: "/shared/built/path" },
            scope: "user",
            addedAt: "2026-01-01T00:00:00.000Z",
          })
        );
        return registry;
      }

      function seedRegistrations(
        toolId: ToolId,
        binary: string
      ): { manifest: Manifest; records: ToolRecords } {
        const manifest = Manifest.create();
        manifest.addTool(toolId, "1.0.0", []);
        const records: ToolRecords = new Map();
        records.set(toolId, {
          binary,
          marketplaces: [
            {
              alias: MARKETPLACE,
              hostName: MARKETPLACE,
              provenance: {
                kind: "effective-list",
                root: "/some/built/path",
                sourceType: "local",
                source: "/some/built/path",
              },
            },
          ],
          pluginRefs: [],
        });
        return { manifest, records };
      }

      it("names no cache for a shared marketplace at a host whose profile declares no cache directory (copilot)", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        const logger = new CapturingLogger();
        const useCase = buildUseCase({
          ...seedRegistrations(HOST.copilot, HOST.copilot),
          fs,
          logger,
          activators: new Map([[HOST.copilot, new FakeHostActions({ available: true })]]),
          registry: seedSharedRegistry(),
        });

        await useCase.execute({ ...AT_PROJECT, force: true });

        expect(logger.warnMessages).toStrictEqual([
          `${HOST.copilot}: '${MARKETPLACE}' is shared by every project on this machine — left registered. Its entry survives at userConfigDir()/marketplaces.json.`,
        ]);
      });

      it("detaches project A without host mutation when a shared Copilot source is unreadable", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        fs.setFile(join(PROJECT_ROOT, "marker"), "");
        fs.setFile(join("/other-project", "marker"), "");
        const references = new UserSourceReferencesAdapter(fs, () => "/fake-home/.config/aidd");
        await references.addReference("1.0.0", PROJECT_ROOT);
        await references.addReference("1.0.0", "/other-project");
        const activator = new FakeHostActions({ available: true });
        const { manifest, records } = seedRegistrations(HOST.copilot, HOST.copilot);
        const useCase = new CleanWithKnownHostSource(
          mergingFiles(fs),
          new InMemoryManifestRepository(manifest, PROJECT_ROOT, records),
          new CapturingLogger(),
          new UpdateGitignore(fs),
          new Map([[HOST.copilot, activator]]),
          seedSharedRegistry(),
          undefined,
          new Map(),
          () => "/fake-home",
          references,
          undefined,
          undefined,
          new Map()
        );

        const result = await useCase.execute({ ...AT_PROJECT, force: true });

        expect(result.manifestFound).toBe(true);
        expect(activator.removedMarketplaces).toEqual([]);
        expect(activator.uninstalledPlugins).toEqual([]);
        expect(await references.listAllReferencingProjects()).toEqual(["/other-project"]);
      });

      it("does not uninstall an unclaimed shared ref when its current source is unreadable", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        fs.setFile(join(PROJECT_ROOT, "marker"), "");
        const references = new UserSourceReferencesAdapter(fs, () => "/fake-home/.config/aidd");
        await references.addReference("1.0.0", PROJECT_ROOT);
        const { manifest, records } = seedRegistrations(HOST.copilot, HOST.copilot);
        records.set(HOST.copilot, {
          binary: HOST.copilot,
          marketplaces: records.get(HOST.copilot)?.marketplaces ?? [],
          pluginRefs: [`demo@${MARKETPLACE}`],
        });
        const activator = new FakeHostActions({ available: true });
        const useCase = new CleanWithKnownHostSource(
          mergingFiles(fs),
          new InMemoryManifestRepository(manifest, PROJECT_ROOT, records),
          new CapturingLogger(),
          new UpdateGitignore(fs),
          new Map([[HOST.copilot, activator]]),
          seedSharedRegistry(),
          undefined,
          new Map(),
          () => "/fake-home",
          references,
          undefined,
          undefined,
          new Map()
        );

        await useCase.execute({ ...AT_PROJECT, force: true });

        expect(activator.uninstalledPlugins).toEqual([]);
        expect(activator.removedMarketplaces).toEqual([]);
        expect(await references.listAllReferencingProjects()).toEqual([]);
      });

      it("leaves a machine-global ref enabled without a canonical claim even when host source is proven", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        fs.setFile(join(PROJECT_ROOT, "marker"), "");
        const references = new UserSourceReferencesAdapter(fs, () => "/fake-home/.config/aidd");
        await references.addReference("1.0.0", PROJECT_ROOT);
        const { manifest, records } = seedRegistrations(HOST.codex, HOST.codex);
        records.set(HOST.codex, {
          binary: HOST.codex,
          marketplaces: records.get(HOST.codex)?.marketplaces ?? [],
          pluginRefs: [`demo@${MARKETPLACE}`],
        });
        const activator = new FakeHostActions({ available: true });
        const hostRefs = new Map<AiToolId, HostPluginRegistry>([
          [
            HOST.codex,
            new FakeHostPluginRegistry({
              location: "Codex user-global registry",
              refs: new Map([[`demo@${MARKETPLACE}`, { enabled: true }]]),
            }),
          ],
        ]);
        const useCase = new CleanWithKnownHostSource(
          mergingFiles(fs),
          new InMemoryManifestRepository(manifest, PROJECT_ROOT, records),
          new CapturingLogger(),
          new UpdateGitignore(fs),
          new Map([[HOST.codex, activator]]),
          seedSharedRegistry(),
          undefined,
          new Map(),
          () => "/fake-home",
          references,
          hostRefs
        );

        await useCase.execute({ ...AT_PROJECT, force: true });

        expect(activator.uninstalledPlugins).toEqual([]);
        expect(activator.removedMarketplaces).toEqual([]);
        expect(await references.listAllReferencingProjects()).toEqual([]);
      });

      it("names no cache for a shared marketplace at a tool that drives no native CLI (cursor)", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        const logger = new CapturingLogger();
        const useCase = buildUseCase({
          ...seedRegistrations(HOST.cursor, HOST.cursor),
          fs,
          logger,
          activators: new Map([[HOST.cursor, new FakeHostActions({ available: true })]]),
          registry: seedSharedRegistry(),
        });

        await useCase.execute({ ...AT_PROJECT, force: true });

        expect(logger.warnMessages).toStrictEqual([
          `${HOST.cursor}: '${MARKETPLACE}' is shared by every project on this machine — left registered. Its entry survives at userConfigDir()/marketplaces.json.`,
        ]);
      });

      it("never treats a shared marketplace it left registered as one the host forgot, so its cache stays", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        fs.setFile(join(CODEX_CACHE, MARKETPLACE, "leftover.json"), "{}");
        const logger = new CapturingLogger();
        const useCase = buildUseCase({
          ...seedRegistrations(HOST.codex, BINARY),
          fs,
          logger,
          activators: new Map([[BINARY, new FakeHostActions({ available: true })]]),
          registry: seedSharedRegistry(),
        });

        await useCase.execute({ ...AT_PROJECT, force: true });

        expect(fs.has(join(CODEX_CACHE, MARKETPLACE, "leftover.json"))).toBe(true);
        expect(logger.warnMessages).toStrictEqual([
          `${HOST.codex}: '${MARKETPLACE}' is shared by every project on this machine — left registered. Its entry survives at userConfigDir()/marketplaces.json, and its cache at: ${join(CODEX_CACHE, MARKETPLACE)}.`,
          `${HOST.codex}: cache for '${MARKETPLACE}' left in place, its own removal was not confirmed: ${join(CODEX_CACHE, MARKETPLACE)}`,
        ]);
      });

      it("names no surviving cache when the absent binary's profile declares no cache directory (copilot)", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        const logger = new CapturingLogger();
        const useCase = buildUseCase({
          ...seedRegistrations(HOST.copilot, HOST.copilot),
          fs,
          logger,
          activators: new Map(),
          registry: seedSharedRegistry(),
        });

        await useCase.execute({ ...AT_PROJECT, force: true });

        expect(logger.warnMessages).toStrictEqual([
          `${HOST.copilot}: registration left in place, the ${HOST.copilot} CLI is not on the PATH.`,
        ]);
      });

      it("names no surviving cache when the absent binary belongs to a tool that drives no native CLI (cursor)", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        const logger = new CapturingLogger();
        const useCase = buildUseCase({
          ...seedRegistrations(HOST.cursor, HOST.cursor),
          fs,
          logger,
          activators: new Map(),
          registry: seedSharedRegistry(),
        });

        await useCase.execute({ ...AT_PROJECT, force: true });

        expect(logger.warnMessages).toStrictEqual([
          `${HOST.cursor}: registration left in place, the ${HOST.cursor} CLI is not on the PATH.`,
        ]);
      });

      it("names no surviving cache when the absent binary registered no marketplace", async () => {
        const manifest = Manifest.create();
        manifest.addTool(HOST.codex, "1.0.0", []);
        const records = new Map([
          [HOST.codex, { binary: BINARY, marketplaces: [], pluginRefs: [REF] }],
        ]);
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        const logger = new CapturingLogger();
        const useCase = buildUseCase({
          manifest,
          records,
          fs,
          logger,
          activators: new Map(),
          registry: seedMarketplaceRegistry(),
        });

        await useCase.execute({ ...AT_PROJECT, force: true });

        expect(logger.warnMessages).toStrictEqual([
          `${HOST.codex}: registration left in place, the ${HOST.codex} CLI is not on the PATH.`,
        ]);
      });
    });
  });
});
