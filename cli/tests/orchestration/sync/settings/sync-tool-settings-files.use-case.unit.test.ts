import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  catalogReaders,
  settingsDeclaration,
} from "../../../../src/composition/contexts/host-registration.js";
import { registrationRecordRules } from "../../../../src/composition/contexts/installation.js";
import type { HostRegistrationOutcome } from "../../../../src/contexts/host-registration/application/register/registration-outcome.js";
import { marketplaceCatalogProbePath } from "../../../../src/contexts/host-registration/domain/source/catalog-probe-path.js";
import { trackedSharedSettings } from "../../../../src/contexts/installation/application/sync/tracked-shared-settings.js";
import { RecordedPlugin } from "../../../../src/contexts/installation/domain/plugins/recorded-plugin.js";
import { BuildMarketplaceForTool } from "../../../../src/orchestration/sync/settings/build-marketplace-for-tool.use-case.js";
import { SyncToolSettingsFiles } from "../../../../src/orchestration/sync/settings/sync-tool-settings-files.use-case.js";
import { FileHash } from "../../../../src/shared/domain/file-hash.js";
import { InstallationFile } from "../../../../src/shared/domain/installation-file.js";
import { aManifest } from "../../../contexts/installation/testing/manifest.builder.js";
import { CapturingLogger } from "../../../shared/testing/capturing-logger.fake.js";
import { fakeEnsureBuiltMarketplace } from "../../../shared/testing/fake-ensure-built-marketplace.fake.js";
import { InMemoryFileAdapter } from "../../../shared/testing/in-memory-file-adapter.fake.js";
import {
  SYNTHETIC_NATIVE_TOOL,
  SYNTHETIC_PROVEN_TOOL,
  syntheticSyncCatalog,
} from "../../../shared/testing/synthetic-native-tool.builder.js";

const claude = SYNTHETIC_NATIVE_TOOL;
const copilot = SYNTHETIC_PROVEN_TOOL;
const ROOT = "/project";
const MARKETPLACE = {
  name: "aidd-framework",
  source: { kind: "github", repo: "ai-driven-dev/framework" },
  scope: "project",
} as const;

function settingsOf(tool: typeof claude | typeof copilot): string {
  return (
    syntheticSyncCatalog().aiProfileIfAny(tool)?.marketplaceRegistration()?.sharedSettingsFile() ??
    ""
  );
}

function pluginOf(name: string): RecordedPlugin {
  return RecordedPlugin.fromJSON({
    name,
    source: { kind: "github", repo: `owner/${name}` },
    version: "1.0.0",
    strict: false,
    files: {},
    scope: "project",
    marketplace: MARKETPLACE.name,
  });
}

const HOST_NAME = "host-catalog";

function builtCatalogOf(tool: typeof claude | typeof copilot): string {
  return (
    marketplaceCatalogProbePath(syntheticSyncCatalog().aiProfile(tool), `/built/${tool}`) ?? ""
  );
}

function setup(
  tool: typeof claude | typeof copilot,
  onDisk: Record<string, unknown> | string,
  catalogName: string | null = HOST_NAME
) {
  const path = settingsOf(tool);
  const logger = new CapturingLogger();
  const content = typeof onDisk === "string" ? onDisk : JSON.stringify(onDisk);
  const fs = new InMemoryFileAdapter({
    [resolve(ROOT, path)]: content,
    ...(catalogName === null
      ? {}
      : { [builtCatalogOf(tool)]: JSON.stringify({ name: catalogName, plugins: [] }) }),
  });
  const built: string[] = [];
  const manifest = aManifest()
    .withTool(tool, [
      new InstallationFile({ relativePath: path, content, hash: FileHash.of(content) }),
    ])
    .withPlugin(tool, pluginOf("aidd-context"))
    .build();
  const sync = new SyncToolSettingsFiles(
    {
      tracked: trackedSharedSettings({ fs, logger }),
      buildMarketplace: new BuildMarketplaceForTool(
        {
          execute: async (request) => {
            built.push(`${request.target}:${request.marketplace.name}`);
            return fakeEnsureBuiltMarketplace().execute(request);
          },
        },
        logger,
        syntheticSyncCatalog()
      ),
      declaration: {
        ...settingsDeclaration,
        hostNameOf: async (toolId, builtDir) =>
          (
            await catalogReaders(fs).identities.read(
              syntheticSyncCatalog().aiProfile(toolId),
              builtDir
            )
          )?.name,
      },
      refs: registrationRecordRules,
    },
    syntheticSyncCatalog()
  );
  return { sync, fs, manifest, built, path: resolve(ROOT, path), relative: path };
}

const request = (manifest: ReturnType<typeof setup>["manifest"]) =>
  ({ projectRoot: ROOT, manifest, marketplaces: [MARKETPLACE] }) as const;

describe("SyncToolSettingsFiles project-tools", () => {
  it("enables the manifest's plugins in the file as the eviction wrote it", async () => {
    const { sync, fs, manifest, path, relative } = setup(claude, {
      extraKnownMarketplaces: { stale: {} },
      keep: 1,
    });

    const changed = await sync.execute({
      ...request(manifest),
      kind: "project-tools",
      toolIds: [claude],
    });

    const written = JSON.stringify(
      { keep: 1, enabledPlugins: { [`aidd-context@${HOST_NAME}`]: true } },
      null,
      2
    );
    expect(changed).toBe(true);
    await expect(fs.readFile(path)).resolves.toBe(written);
    expect(manifest.getToolFiles(claude).find((f) => f.relativePath === relative)?.hash).toEqual(
      FileHash.of(written)
    );
  });

  it("names no ref on a catalog whose host name cannot be read", async () => {
    const { sync, fs, manifest, path } = setup(claude, {}, null);

    const changed = await sync.execute({
      ...request(manifest),
      kind: "project-tools",
      toolIds: [claude],
    });

    expect(changed).toBe(false);
    await expect(fs.readFile(path)).resolves.toBe("{}");
  });

  it("builds every marketplace for the tool, even when its settings need no change", async () => {
    const { sync, manifest, built } = setup(claude, {
      enabledPlugins: { [`aidd-context@${HOST_NAME}`]: true },
    });

    const changed = await sync.execute({
      ...request(manifest),
      kind: "project-tools",
      toolIds: [claude],
    });

    expect(changed).toBe(false);
    expect(built).toEqual([`${SYNTHETIC_NATIVE_TOOL}:aidd-framework`]);
  });

  it("leaves a tool whose settings file needs the host's proof to the proven-plugins pass", async () => {
    const { sync, manifest, built } = setup(copilot, {});

    const changed = await sync.execute({
      ...request(manifest),
      kind: "project-tools",
      toolIds: [copilot],
    });

    expect(changed).toBe(false);
    expect(built).toEqual([]);
  });
});

describe("SyncToolSettingsFiles proven-plugins", () => {
  const outcome: HostRegistrationOutcome = {
    marketplaces: [{ alias: "aidd-framework", hostName: "host-name" }],
    preservedMarketplaces: [],
    catalogClaims: [],
    pluginRefs: ["proven@host-name", "other@elsewhere"],
    buildFailed: false,
  };

  it("enables only the refs the host proved, in the file of a tool that needs the proof", async () => {
    const { sync, fs, manifest, path } = setup(copilot, {});

    const changed = await sync.execute({
      ...request(manifest),
      kind: "proven-plugins",
      outcomes: new Map([[copilot, outcome]]),
    });

    expect(changed).toBe(true);
    expect(JSON.parse(await fs.readFile(path))).toEqual({
      enabledPlugins: { "proven@host-name": true },
    });
  });

  it("writes nothing for a tool whose settings file needs no proof", async () => {
    const { sync, fs, manifest, path } = setup(claude, {});

    const changed = await sync.execute({
      ...request(manifest),
      kind: "proven-plugins",
      outcomes: new Map([[claude, outcome]]),
    });

    expect(changed).toBe(false);
    await expect(fs.readFile(path)).resolves.toBe("{}");
  });
});
