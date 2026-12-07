import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CheckFileReferences } from "../../../src/contexts/installation/application/doctor/check-file-references.use-case.js";
import { CheckMergeFiles } from "../../../src/contexts/installation/application/doctor/check-merge-files.use-case.js";
import { CheckPluginDrift } from "../../../src/contexts/installation/application/doctor/check-plugin-drift.use-case.js";
import { CheckProjectLayout } from "../../../src/contexts/installation/application/doctor/check-project-layout.use-case.js";
import { CheckTrackedFiles } from "../../../src/contexts/installation/application/doctor/check-tracked-files.use-case.js";
import { InspectInstallation } from "../../../src/contexts/installation/application/doctor/inspect-installation.use-case.js";
import { DetectPluginDrift } from "../../../src/contexts/installation/application/shared/detect-plugin-drift.use-case.js";
import type { ScopeRecords } from "../../../src/contexts/installation/contract/records/scope-records.js";
import { Manifest } from "../../../src/contexts/installation/domain/manifest.js";
import { RecordedPlugin } from "../../../src/contexts/installation/domain/plugins/recorded-plugin.js";
import type { FileMerger } from "../../../src/contexts/installation/ports/file-merger.js";
import type { ManifestRepository } from "../../../src/contexts/installation/ports/manifest-repository.js";
import { resolveHomeTemplate } from "../../../src/contexts/tools/contract/home-path.js";
import { RunDoctor } from "../../../src/orchestration/doctor/run-doctor.use-case.js";
import { FileHash } from "../../../src/shared/domain/file-hash.js";
import type { FileReader } from "../../../src/shared/ports/file-reader.js";
import { aManifest } from "../../contexts/installation/testing/manifest.builder.js";
import { hostInspector } from "../../shared/testing/host-inspector.builder.js";
import { InMemoryMarketplaceRegistry } from "../../shared/testing/in-memory-marketplace-registry.fake.js";
import { NO_CONFIG_FILES } from "../../shared/testing/no-config-files.fake.js";
import {
  SYNTHETIC_NATIVE_TOOL,
  SYNTHETIC_USER_PLUGINS,
  SYNTHETIC_USER_TOOL,
  syntheticNativeFamilyCatalog,
} from "../../shared/testing/synthetic-native-tool.builder.js";
import { checkRegistrationOver } from "../testing/build-check-registration.builder.js";

const homedir = (): string => "/home/dev";

const EXPECTED_HASH = "abc123abc123abc123abc123abc123ab";
const DRIFTED_HASH = "def456def456def456def456def456de";
const PLUGIN_FILE = `.${SYNTHETIC_NATIVE_TOOL}/plugins/my-plugin/commands/cmd.md`;

function makeManifest(pluginFileHash: string): Manifest {
  const manifest = aManifest()
    .withTool(SYNTHETIC_NATIVE_TOOL, [])
    .withPlugin(
      SYNTHETIC_NATIVE_TOOL,
      RecordedPlugin.fromJSON({
        name: "my-plugin",
        source: { kind: "local", path: "/some/path" },
        version: "1.0.0",
        strict: false,
        files: { [PLUGIN_FILE]: pluginFileHash },
        scope: "project",
      })
    )
    .build();
  return manifest;
}

function makeFs(fileExists: boolean, diskHash: string): FileReader & FileMerger {
  return {
    ...NO_CONFIG_FILES,
    fileExists: async () => fileExists,
    isExecutable: async () => false,
    isDirectory: async () => false,
    realpath: async (path: string) => path,
    readFileIfReadable: async () => "",
    realpathIfResolvable: async (path: string) => path,
    readFileHash: async () => new FileHash(diskHash),
    readFile: async () => "",
    listDirectory: async () => [],
    listFilesRecursive: async () => [],
  };
}

function makeManifestRepo(manifest: Manifest): ManifestRepository & ScopeRecords {
  return {
    path: "/proj/.aidd/manifest.json",
    load: async () => manifest,
    save: async () => {},
    delete: async () => {},
    loadRecords: async () => new Map(),
    saveRecords: async () => {},
  };
}

function pluginCheck(fs: FileReader, manifest: Manifest): CheckPluginDrift {
  return new CheckPluginDrift(
    makeManifestRepo(manifest),
    new DetectPluginDrift(fs, syntheticNativeFamilyCatalog(), homedir)
  );
}

function makeDoctorUseCase(fs: FileReader & FileMerger, manifest: Manifest): RunDoctor {
  const manifests = makeManifestRepo(manifest);
  return new RunDoctor(
    {
      inspect: new InspectInstallation({
        manifestRepo: manifests,
        tracked: new CheckTrackedFiles(manifests, fs),
        merge: new CheckMergeFiles(manifests, fs, syntheticNativeFamilyCatalog()),
        references: new CheckFileReferences(manifests, fs),
        plugin: new CheckPluginDrift(
          manifests,
          new DetectPluginDrift(fs, syntheticNativeFamilyCatalog(), homedir)
        ),
      }),
      layout: new CheckProjectLayout(manifests, fs, syntheticNativeFamilyCatalog()),
      registration: checkRegistrationOver(
        manifests,
        fs,
        new InMemoryMarketplaceRegistry(),
        () => false,
        hostInspector(syntheticNativeFamilyCatalog(), {
          fs: fs,
          pluginRegistries: new Map(),
          marketplaceRegistries: new Map(),
        }),
        () => "/user-cache",
        "1.0.0",
        syntheticNativeFamilyCatalog()
      ),
      authentication: { execute: async () => [] },
    },
    syntheticNativeFamilyCatalog()
  );
}

describe("DoctorUseCase - plugin integrity", () => {
  describe("when plugin file is missing", () => {
    it("reports a missing plugin issue", async () => {
      const manifest = makeManifest(EXPECTED_HASH);
      const fs = makeFs(false, EXPECTED_HASH);
      const useCase = makeDoctorUseCase(fs, manifest);

      const report = await useCase.execute({
        projectRoot: "/proj",
      });

      expect(report.pluginIssues).toHaveLength(1);
      expect(report.pluginIssues[0].issue).toBe("missing");
      expect(report.pluginIssues[0].pluginName).toBe("my-plugin");
      expect(report.pluginIssues[0].filePath).toBe(PLUGIN_FILE);
      expect(report.healthy).toBe(false);
    });
  });

  describe("when plugin file has hash mismatch", () => {
    it("reports a hash-mismatch plugin issue", async () => {
      const manifest = makeManifest(EXPECTED_HASH);
      const fs = makeFs(true, DRIFTED_HASH);
      const useCase = makeDoctorUseCase(fs, manifest);

      const report = await useCase.execute({
        projectRoot: "/proj",
      });

      expect(report.pluginIssues).toHaveLength(1);
      expect(report.pluginIssues[0].issue).toBe("hash-mismatch");
      expect(report.pluginIssues[0].toolId).toBe(SYNTHETIC_NATIVE_TOOL);
    });
  });

  describe("when all plugin files are present and correct", () => {
    it("returns empty pluginIssues", async () => {
      const manifest = makeManifest(EXPECTED_HASH);
      const fs = makeFs(true, EXPECTED_HASH);
      const useCase = makeDoctorUseCase(fs, manifest);

      const report = await useCase.execute({
        projectRoot: "/proj",
      });

      expect(report.pluginIssues).toHaveLength(0);
    });
  });

  describe("when pluginName filter is set", () => {
    it("only checks the specified plugin", async () => {
      const manifest = makeManifest(EXPECTED_HASH);
      const fs = makeFs(false, EXPECTED_HASH);
      const useCase = makeDoctorUseCase(fs, manifest);

      const report = await useCase.execute({
        projectRoot: "/proj",
        pluginName: "other-plugin",
      });

      expect(report.pluginIssues).toHaveLength(0);
    });
  });

  describe("when narrowed to a set of tools", () => {
    it("ignores the plugins of a tool outside the set", async () => {
      const fs = makeFs(false, EXPECTED_HASH);
      const useCase = pluginCheck(fs, makeManifest(EXPECTED_HASH));

      const issues = await useCase.execute({
        projectRoot: "/proj",
        allowedIds: new Set([SYNTHETIC_USER_TOOL]),
      });

      expect(issues).toStrictEqual([]);
    });

    it("still checks the plugins of a tool inside the set", async () => {
      const fs = makeFs(false, EXPECTED_HASH);
      const useCase = pluginCheck(fs, makeManifest(EXPECTED_HASH));

      const issues = await useCase.execute({
        projectRoot: "/proj",
        allowedIds: new Set([SYNTHETIC_NATIVE_TOOL]),
      });

      expect(issues).toStrictEqual([
        {
          toolId: SYNTHETIC_NATIVE_TOOL,
          pluginName: "my-plugin",
          issue: "missing",
          filePath: PLUGIN_FILE,
        },
      ]);
    });
  });

  describe("when a user-scope plugin was never installed on this machine", () => {
    it("reports one not-installed-on-machine issue, not one 'missing' issue per file", async () => {
      const manifest = aManifest()
        .withTool(SYNTHETIC_USER_TOOL, [])
        .withPlugin(
          SYNTHETIC_USER_TOOL,
          RecordedPlugin.fromJSON({
            name: "aidd-test",
            source: { kind: "local", path: "/some/path" },
            version: "1.0.0",
            strict: false,
            files: { "a/one.md": EXPECTED_HASH, "a/two.md": EXPECTED_HASH },
            scope: "user",
          })
        )
        .build();
      const fs = makeFs(false, EXPECTED_HASH);
      const useCase = pluginCheck(fs, manifest);

      const issues = await useCase.execute({
        projectRoot: "/proj",
        allowedIds: null,
      });

      expect(issues).toHaveLength(1);
      expect(issues[0].issue).toBe("not-installed-on-machine");
      expect(issues[0].toolId).toBe(SYNTHETIC_USER_TOOL);
      expect(issues.filter((i) => i.issue === "missing")).toHaveLength(0);
    });
  });

  describe("when plugin is installed under user-scope (user-scope tool)", () => {
    it("checks files under the resolved user-scope base dir, not projectRoot", async () => {
      const manifest = Manifest.create();
      manifest.addTool(SYNTHETIC_USER_TOOL, "1.0.0", []);
      const userBaseDir = resolveHomeTemplate(SYNTHETIC_USER_PLUGINS, homedir());
      const userScopeRelPath = "aidd-context/skills/06-discovery/SKILL.md";
      manifest.addPlugin(
        SYNTHETIC_USER_TOOL,
        RecordedPlugin.fromJSON({
          name: "aidd-context",
          source: { kind: "local", path: "/some/path" },
          version: "1.0.0",
          strict: false,
          files: { [userScopeRelPath]: EXPECTED_HASH },
          scope: "user",
        })
      );
      const checkedPaths: string[] = [];
      const fs: FileReader & FileMerger = {
        ...NO_CONFIG_FILES,
        fileExists: async (p: string) => {
          checkedPaths.push(p);
          return true;
        },
        isExecutable: async () => false,
        isDirectory: async () => false,
        realpath: async (path: string) => path,
        readFileIfReadable: async () => "",
        realpathIfResolvable: async (path: string) => path,
        readFileHash: async () => new FileHash(EXPECTED_HASH),
        readFile: async () => "",
        listDirectory: async () => [],
        listFilesRecursive: async () => [],
      };
      const pluginUseCase = pluginCheck(fs, manifest);

      await pluginUseCase.execute({
        projectRoot: "/proj",
        allowedIds: null,
      });

      const expectedAbs = join(userBaseDir, userScopeRelPath);
      expect(checkedPaths).toContain(expectedAbs);
      expect(checkedPaths.every((p) => !p.startsWith("/proj/aidd-context"))).toBe(true);
    });
  });
});
