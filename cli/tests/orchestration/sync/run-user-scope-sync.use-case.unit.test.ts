import { describe, expect, it } from "vitest";
import { ReadMachineInstallation } from "../../../src/contexts/installation/application/doctor/read-machine-installation.use-case.js";
import { RecordedPlugin } from "../../../src/contexts/installation/domain/plugins/recorded-plugin.js";
import {
  SyncFailedError,
  UserScopeFilterUnsupportedError,
} from "../../../src/orchestration/orchestration.error.js";
import { RunUserScopeSync } from "../../../src/orchestration/sync/run-user-scope-sync.use-case.js";
import { aManifest } from "../../contexts/installation/testing/manifest.builder.js";
import { manifestRepositoryLoading } from "../../shared/testing/partial-ports.builder.js";
import {
  SYNTHETIC_LISTED_TOOL,
  SYNTHETIC_NATIVE_TOOL,
  syntheticSyncCatalog,
} from "../../shared/testing/synthetic-native-tool.builder.js";
import { ACTIVATED_NOTHING } from "../testing/run-sync.builder.js";

const GIVEN = { projectRoot: "/p", files: [] };

function aRun(failed = false, registered = true) {
  const calls: string[] = [];
  const synced: unknown[] = [];
  const refreshes: unknown[] = [];
  const syncs: unknown[] = [];
  const machine = aManifest()
    .withTool(SYNTHETIC_NATIVE_TOOL, [])
    .withPlugin(
      SYNTHETIC_NATIVE_TOOL,
      RecordedPlugin.fromMetadata({
        name: "aidd-dev",
        version: "1.0.0",
        source: { kind: "github", repo: "ai-driven-dev/framework" },
        strict: true,
        scope: "user",
      })
    )
    .build();
  const stamped: unknown[] = [];
  const useCase = new RunUserScopeSync(
    {
      stamp: {
        execute: async ({ toolIds }) => {
          calls.push("stamp");
          stamped.push(toolIds);
        },
      },
      machine: new ReadMachineInstallation(manifestRepositoryLoading(async () => machine)),
      userPlugins: {
        execute: async (command) => {
          calls.push("refresh");
          refreshes.push(command);
          return ["aidd-dev"];
        },
      },
      syncSettings: {
        execute: async (command) => {
          calls.push("syncSettings");
          syncs.push(command);
          return failed
            ? {
                ...ACTIVATED_NOTHING,
                errors: [{ scope: SYNTHETIC_NATIVE_TOOL, error: "x" }],
                failed: true,
              }
            : {
                ...ACTIVATED_NOTHING,
                activated: [SYNTHETIC_NATIVE_TOOL],
                registered: registered ? [SYNTHETIC_NATIVE_TOOL] : [],
              };
        },
      },
    },
    syntheticSyncCatalog()
  );
  const report = {
    activated: () => calls.push("report activated"),
    synced: (outcome: unknown) => {
      calls.push("report synced");
      synced.push(outcome);
    },
  };
  return { useCase, report, calls, refreshes, syncs, synced, stamped };
}

describe("syncing the user scope", () => {
  it.each([
    [
      { ...GIVEN, plugin: "aidd-dev" },
      new UserScopeFilterUnsupportedError("--plugin", "sync --plugin <name>"),
    ],
    [
      { ...GIVEN, files: ["a.md"] },
      new UserScopeFilterUnsupportedError("a file argument", "sync <files...>"),
    ],
  ])(
    "refuses a filter that has no user-scope counterpart before doing anything",
    async (command, error) => {
      const run = aRun();

      await expect(run.useCase.execute(command, run.report)).rejects.toThrow(error);
      expect(run.calls).toEqual([]);
    }
  );

  it("refreshes the files of each tool with user plugins, activates, then reports", async () => {
    const run = aRun();

    await run.useCase.execute(GIVEN, run.report);

    expect(run.calls).toEqual([
      "refresh",
      "syncSettings",
      "report activated",
      "report synced",
      "stamp",
    ]);
    expect(run.refreshes).toEqual([
      { toolIds: [SYNTHETIC_NATIVE_TOOL], projectRoot: "/p", scope: "user", rebuild: true },
    ]);
  });

  it("stamps the running version on the machine's tools once the sync succeeded", async () => {
    const run = aRun();

    await run.useCase.execute(GIVEN, run.report);

    expect(run.stamped).toEqual([[SYNTHETIC_NATIVE_TOOL]]);
  });

  it("stamps nothing for a named tool the machine never installed", async () => {
    const run = aRun();

    await run.useCase.execute({ ...GIVEN, tool: SYNTHETIC_LISTED_TOOL }, run.report);

    expect(run.stamped).toEqual([[]]);
  });

  it("throws after reporting the activation, and reports no sync, when the activation failed", async () => {
    const run = aRun(true);

    await expect(run.useCase.execute(GIVEN, run.report)).rejects.toThrow(
      new SyncFailedError([{ scope: SYNTHETIC_NATIVE_TOOL, error: "x" }])
    );
    expect(run.calls.at(-1)).toBe("report activated");
    expect(run.stamped).toEqual([]);
  });

  it("reports as synced only the tools whose registration the host holds", async () => {
    const refused = aRun(false, false);
    await refused.useCase.execute(GIVEN, refused.report);
    const held = aRun();
    await held.useCase.execute(GIVEN, held.report);

    expect(refused.synced).toEqual([{ registered: [], refreshed: ["aidd-dev"] }]);
    expect(held.synced).toEqual([{ registered: [SYNTHETIC_NATIVE_TOOL], refreshed: ["aidd-dev"] }]);
  });
});
