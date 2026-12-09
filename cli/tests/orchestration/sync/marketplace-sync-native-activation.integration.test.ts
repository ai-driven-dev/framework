import { describe, expect, it } from "vitest";
import { answeredRegistry } from "../../../src/contexts/host-registration/domain/reading/host-registration-answers.js";
import { Manifest } from "../../../src/contexts/installation/domain/manifest.js";
import { CapturingLogger } from "../../shared/testing/capturing-logger.fake.js";
import { fakeEnsureBuiltMarketplace } from "../../shared/testing/fake-ensure-built-marketplace.fake.js";
import { FakeHostActions } from "../../shared/testing/fake-host-actions.fake.js";
import { InMemoryFileAdapter } from "../../shared/testing/in-memory-file-adapter.fake.js";
import { InMemoryManifestRepository } from "../../shared/testing/in-memory-manifest-repository.fake.js";
import { InMemoryMarketplaceRegistry } from "../../shared/testing/in-memory-marketplace-registry.fake.js";
import { marketplaceSync } from "../../shared/testing/marketplace-sync.builder.js";
import {
  SYNTHETIC_TOOL,
  syntheticNativeCatalog,
} from "../../shared/testing/synthetic-tool-id.builder.js";
import {
  MARKETPLACE,
  marketplace,
  nativeActivationOf,
  PLUGIN,
  PROJECT_ROOT,
  REF,
  seededBuiltCatalog,
} from "../testing/marketplace-sync-native-activation.builder.js";

const tool = SYNTHETIC_TOOL;
const { buildSync, manifestWithPlugin, nativeSource, readableHostPlugins } = nativeActivationOf({
  tools: syntheticNativeCatalog(tool),
  tool,
});

describe("native activation", () => {
  describe("syncing settings registers the plugin with the host's own CLI", () => {
    it("drives the host CLI with the same ref the diagnostic looks up", async () => {
      const activator = new FakeHostActions({ available: true });
      const { useCase, registry } = buildSync(activator);
      await registry.save(PROJECT_ROOT, marketplace());

      await useCase.execute({ projectRoot: PROJECT_ROOT });

      expect(activator.enabledPlugins).toContain(REF);
      expect(activator.enabledPlugins[0]).toBe(REF);
    });

    it("registers nothing when the host CLI is not available, and does not fail the sync", async () => {
      const activator = new FakeHostActions({ available: false });
      const { useCase, registry } = buildSync(activator);
      await registry.save(PROJECT_ROOT, marketplace());

      await useCase.execute({ projectRoot: PROJECT_ROOT });

      expect(activator.enabledPlugins).toEqual([]);
    });

    // `mergeEnabledPlugins` skips an unresolved marketplace with a bare `continue`.
    it("registers nothing for a plugin whose marketplace does not resolve, and says nothing about it", async () => {
      const activator = new FakeHostActions({ available: true });
      const { useCase, registry } = buildSync(activator, "a-marketplace-nobody-added");
      await registry.save(PROJECT_ROOT, marketplace());

      await useCase.execute({ projectRoot: PROJECT_ROOT });

      expect(activator.enabledPlugins).toEqual([]);
      const answered = answeredRegistry(tool, { location: "/registry", refs: new Map() }, true);

      expect("refs" in answered && answered.refs.has(`${PLUGIN}@a-marketplace-nobody-added`)).toBe(
        false
      );
    });
  });

  describe("nativeRegistrations reflects what the host's own CLI was asked to register", () => {
    it("records binary, marketplaces and pluginRefs after a successful activation", async () => {
      const activator = new FakeHostActions({ available: true });
      const { useCase, registry, manifestRepo } = buildSync(activator);
      await registry.save(PROJECT_ROOT, marketplace());

      await useCase.execute({ projectRoot: PROJECT_ROOT });

      expect(manifestRepo.records.get(tool)).toEqual({
        binary: tool,
        marketplaces: [
          {
            alias: MARKETPLACE,
            hostName: MARKETPLACE,
            provenance: { kind: "registry", source: `/built/${tool}` },
          },
        ],
        pluginRefs: [REF],
      });
    });

    it("records nothing when the host CLI is not available", async () => {
      const activator = new FakeHostActions({ available: false });
      const { useCase, registry, manifestRepo } = buildSync(activator);
      await registry.save(PROJECT_ROOT, marketplace());

      await useCase.execute({ projectRoot: PROJECT_ROOT });

      expect(manifestRepo.records.get(tool)).toBeUndefined();
    });

    it("re-registers through the host CLI when the manifest's record has gone stale", async () => {
      const activator = new FakeHostActions({ available: true });
      const { useCase, registry, manifestRepo } = buildSync(activator);
      manifestRepo.records.set(tool, {
        binary: tool,
        marketplaces: [
          {
            alias: MARKETPLACE,
            hostName: MARKETPLACE,
            provenance: { kind: "registry", source: `/built/${tool}` },
          },
        ],
        pluginRefs: [REF],
      });
      await registry.save(PROJECT_ROOT, marketplace());

      await useCase.execute({ projectRoot: PROJECT_ROOT });

      expect(activator.enabledPlugins).toContain(REF);
      expect(manifestRepo.records.get(tool)).toEqual({
        binary: tool,
        marketplaces: [
          {
            alias: MARKETPLACE,
            hostName: MARKETPLACE,
            provenance: { kind: "registry", source: `/built/${tool}` },
          },
        ],
        pluginRefs: [REF],
      });
    });

    // The local alias may differ from the declared name, and `claude` knows only the latter.
    it("drives the host CLI and records the catalog's own name when this project's local alias differs from it", async () => {
      const CATALOG_NAME = "aidd-framework-catalog";
      const activator = new FakeHostActions({ available: true });
      const registry = new InMemoryMarketplaceRegistry();
      const fs = new InMemoryFileAdapter({
        [`/built/${tool}/.plugin/marketplace.json`]: JSON.stringify({
          name: CATALOG_NAME,
          version: "1.0.0",
          plugins: [],
        }),
      });
      const manifestRepo = manifestWithPlugin();
      const useCase = marketplaceSync({
        tools: syntheticNativeCatalog(tool),
        fs,
        manifestRepo,
        marketplaceRegistry: registry,
        logger: new CapturingLogger(),
        activators: new Map([[tool, activator]]),
        ensureBuilt: fakeEnsureBuiltMarketplace(),
        hostPluginRegistries: readableHostPlugins(),
        nativeSources: nativeSource(activator, CATALOG_NAME),
      });
      await registry.save(PROJECT_ROOT, marketplace());

      await useCase.execute({ projectRoot: PROJECT_ROOT });

      expect(activator.enabledPlugins).toEqual([`${PLUGIN}@${CATALOG_NAME}`]);
      expect(activator.enabledPlugins).not.toContain(REF);
      expect(manifestRepo.records.get(tool)).toEqual({
        binary: tool,
        marketplaces: [
          {
            alias: MARKETPLACE,
            hostName: CATALOG_NAME,
            provenance: { kind: "registry", source: `/built/${tool}` },
          },
        ],
        pluginRefs: [`${PLUGIN}@${CATALOG_NAME}`],
      });
    });
  });

  // `buildSync` always installs a plugin: a `refs.length === 0` guard would still pass other tests.
  describe("registering a marketplace does not wait for a plugin to point at it", () => {
    it("registers every known marketplace even when the manifest declares no plugin", async () => {
      const activator = new FakeHostActions({ available: true });
      const registry = new InMemoryMarketplaceRegistry();
      const fs = seededBuiltCatalog(tool);
      const manifest = Manifest.create();
      manifest.addTool(tool, "test", []);
      const manifestRepo = new InMemoryManifestRepository(manifest);
      const useCase = marketplaceSync({
        tools: syntheticNativeCatalog(tool),
        fs,
        manifestRepo,
        marketplaceRegistry: registry,
        logger: new CapturingLogger(),
        activators: new Map([[tool, activator]]),
        ensureBuilt: fakeEnsureBuiltMarketplace(),
        hostPluginRegistries: readableHostPlugins(),
        nativeSources: nativeSource(activator),
      });
      await registry.save(PROJECT_ROOT, marketplace());

      await useCase.execute({ projectRoot: PROJECT_ROOT });

      expect(activator.addedMarketplaces).not.toEqual([]);
    });
  });

  // Asking about the alias would answer "dead" and force-remove a name the host never held.
});
