import { describe, expect, it, vi } from "vitest";
import { remoteFrameworkSource } from "../../../src/contexts/distribution/contract/framework-source.js";
import type {
  ConfigureMachineScope,
  ConfigureMachineScopeRequest,
} from "../../../src/contexts/installation/application/install/configure-machine-scope.use-case.js";
import { SetupFlow } from "../../../src/orchestration/setup/setup-flow.model.js";
import { SetupMachineScope } from "../../../src/orchestration/setup/setup-machine-scope.use-case.js";
import type { SyncSettingsResult } from "../../../src/orchestration/sync/settings/sync-settings.js";
import type { AiToolId } from "../../../src/shared/domain/tool.js";
import {
  SECOND_SYNTHETIC_TOOL,
  SYNTHETIC_TOOL,
  syntheticConfig,
  syntheticFlowTools,
  syntheticMixedCatalog,
} from "../../shared/testing/synthetic-tool-id.builder.js";

const PROJECT = "/project";
const SOURCE = remoteFrameworkSource();
const ACTIVATION: SyncSettingsResult = {
  activated: [SYNTHETIC_TOOL],
  registered: [SYNTHETIC_TOOL],
  enabled: new Map([[SYNTHETIC_TOOL, ["alpha"]]]),
  binaryMissing: [],
  warnings: [],
  failed: false,
  errors: [],
};

const COPYING = syntheticConfig("syntheticcopy");
const COPYING_TOOL = COPYING.toolId;

function flow(pluginNames: string[] = ["alpha"], aiTools: string[] = [SYNTHETIC_TOOL]): SetupFlow {
  return new SetupFlow({
    ...syntheticFlowTools(syntheticMixedCatalog([COPYING])),
    supportsUserScopeActivation: () => true,
    projectRoot: PROJECT,
    source: SOURCE,
    aiTools,
    pluginMode: "named",
    pluginNames,
    scope: "user",
  });
}

function build(
  initialized: boolean,
  {
    activation = ACTIVATION,
    copied = new Map<AiToolId, readonly string[]>(),
    plugins = ["alpha"],
  } = {}
) {
  const calls: string[] = [];
  const record = <T>(name: string, value: T) =>
    vi.fn(async (..._args: unknown[]) => {
      calls.push(name);
      return value;
    });
  const configuredTools: string[] = [];
  const configure: Pick<ConfigureMachineScope, "execute"> = {
    execute: <T>({ toolIds, whileHeld }: ConfigureMachineScopeRequest<T>) => {
      calls.push("configure");
      configuredTools.push(...toolIds);
      return whileHeld(initialized);
    },
  };
  const resolveSource = { execute: record("resolveSource", SOURCE) };
  const register = record("register", undefined);
  const sync = vi.fn(async (_options: unknown) => {
    calls.push("sync");
    return activation;
  });
  const installPlugins = {
    execute: vi.fn(async (_options: unknown) => {
      calls.push("installPlugins");
      return { plugins, copied };
    }),
  };
  const useCase = new SetupMachineScope({
    configureMachineScope: configure,
    resolveSource,
    register,
    syncMachineScope: sync,
    installPlugins,
  });
  return { useCase, calls, register, sync, installPlugins, configuredTools };
}

describe("setting up the machine scope", () => {
  it("resolves the source first, then works inside the machine configuration in order", async () => {
    const { useCase, calls } = build(true);

    await useCase.execute(flow());

    expect(calls).toEqual(["resolveSource", "configure", "register", "installPlugins", "sync"]);
  });

  it("registers the resolved source, installs the named plugins and enables them machine-wide", async () => {
    const { useCase, register, installPlugins, sync, configuredTools } = build(true);
    const f = flow();

    const result = await useCase.execute(f);

    expect(register).toHaveBeenCalledWith(f, SOURCE);
    expect(configuredTools).toEqual([SYNTHETIC_TOOL]);
    expect(installPlugins.execute).toHaveBeenCalledWith({
      projectRoot: PROJECT,
      toolIds: [SYNTHETIC_TOOL],
      mode: "named",
      pluginNames: ["alpha"],
    });
    expect(sync).toHaveBeenCalledWith({
      projectRoot: PROJECT,
      toolIds: [SYNTHETIC_TOOL],
      enablePlugins: ["alpha"],
    });
    expect(result).toEqual({
      kind: "initialized",
      install: { results: [] },
      activation: ACTIVATION,
      context: undefined,
      globalPlugins: ["alpha"],
      globalPluginsByTool: new Map([[SYNTHETIC_TOOL, ["alpha"]]]),
      globalRegistered: true,
    });
  });

  it("says up-to-date when the machine record was already there", async () => {
    const { useCase } = build(false);

    expect((await useCase.execute(flow())).kind).toBe("up-to-date");
  });

  describe("crediting a plugin to the tools that hold it", () => {
    const REFUSED_TOOL = SECOND_SYNTHETIC_TOOL;
    const TOOLS = [SYNTHETIC_TOOL, REFUSED_TOOL, COPYING_TOOL];

    function runAcross(activation: Partial<SyncSettingsResult>) {
      const { useCase } = build(true, {
        activation: { ...ACTIVATION, ...activation },
        plugins: ["alpha", "beta"],
        copied: new Map([
          [REFUSED_TOOL, ["alpha", "beta"]],
          [COPYING_TOOL, ["alpha", "beta"]],
        ]),
      });
      return useCase.execute(flow(["alpha", "beta"], TOOLS));
    }

    it("credits a tool its enabled plugins only, and a copy-only tool its copied ones", async () => {
      const result = await runAcross({
        activated: [SYNTHETIC_TOOL, REFUSED_TOOL],
        enabled: new Map([[SYNTHETIC_TOOL, ["alpha"]]]),
      });

      expect(result.globalPluginsByTool).toEqual(
        new Map([
          [SYNTHETIC_TOOL, ["alpha"]],
          [COPYING_TOOL, ["alpha", "beta"]],
        ])
      );
    });

    it("credits nothing to a tool whose host refused the run", async () => {
      const result = await runAcross({
        activated: [],
        registered: [],
        enabled: new Map(),
        errors: [{ scope: REFUSED_TOOL, error: new Error("refused") }],
        failed: true,
      });

      expect(result.globalPluginsByTool?.has(REFUSED_TOOL)).toBe(false);
    });

    it("credits nothing to a tool whose binary is missing", async () => {
      const result = await runAcross({
        activated: [],
        registered: [],
        enabled: new Map(),
        binaryMissing: [{ toolId: REFUSED_TOOL, binary: REFUSED_TOOL }],
      });

      expect(result.globalPluginsByTool?.has(REFUSED_TOOL)).toBe(false);
    });
  });

  describe("registering the shared source", () => {
    function registeredWith(activation: Partial<SyncSettingsResult>, toolId: AiToolId) {
      const { useCase } = build(true, {
        activation: { ...ACTIVATION, activated: [], registered: [], ...activation },
        plugins: [],
      });
      return useCase.execute(flow(["alpha"], [toolId])).then((result) => result.globalRegistered);
    }

    it("holds when a host proved its registration", async () => {
      expect(
        await registeredWith(
          { activated: [SYNTHETIC_TOOL], registered: [SYNTHETIC_TOOL] },
          SYNTHETIC_TOOL
        )
      ).toBe(true);
    });

    it("does not hold when a host ran and left its registration untouched", async () => {
      expect(await registeredWith({ activated: [SYNTHETIC_TOOL] }, SYNTHETIC_TOOL)).toBe(false);
    });

    it("does not hold when a host refused the run", async () => {
      expect(
        await registeredWith(
          { errors: [{ scope: SYNTHETIC_TOOL, error: new Error("refused") }], failed: true },
          SYNTHETIC_TOOL
        )
      ).toBe(false);
    });

    it("holds for a tool no host drives", async () => {
      expect(await registeredWith({}, COPYING_TOOL)).toBe(true);
    });

    it("holds for a tool whose host CLI is missing: nothing was refused", async () => {
      expect(
        await registeredWith(
          { binaryMissing: [{ toolId: SECOND_SYNTHETIC_TOOL, binary: SECOND_SYNTHETIC_TOOL }] },
          SECOND_SYNTHETIC_TOOL
        )
      ).toBe(true);
    });

    it("holds as soon as one tool holds it, however another fared", async () => {
      const { useCase } = build(true, {
        activation: { ...ACTIVATION, activated: [SYNTHETIC_TOOL], registered: [] },
        plugins: [],
      });

      const result = await useCase.execute(flow(["alpha"], [SYNTHETIC_TOOL, COPYING_TOOL]));

      expect(result.globalRegistered).toBe(true);
    });
  });
});
