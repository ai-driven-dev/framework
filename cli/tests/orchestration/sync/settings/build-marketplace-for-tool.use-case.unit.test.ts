import { describe, expect, it, vi } from "vitest";
import type { HostedVariantLookup } from "../../../../src/contexts/distribution/application/publish/locate-hosted-variant.use-case.js";
import { remoteFrameworkSource } from "../../../../src/contexts/distribution/contract/framework-source.js";
import { FRAMEWORK_MARKETPLACE_NAME } from "../../../../src/contexts/distribution/contract/marketplace.js";
import type { MarketplaceToBuild } from "../../../../src/contexts/installation/contract/built-marketplace.js";
import { BuildMarketplaceForTool } from "../../../../src/orchestration/sync/settings/build-marketplace-for-tool.use-case.js";
import type { ToolId } from "../../../../src/shared/domain/tool.js";
import { CapturingLogger } from "../../../shared/testing/capturing-logger.fake.js";
import { fakeEnsureBuiltMarketplace } from "../../../shared/testing/fake-ensure-built-marketplace.fake.js";
import {
  SECOND_SYNTHETIC_TOOL,
  SYNTHETIC_IDE_TOOL,
  syntheticConfig,
  syntheticMixedCatalog,
} from "../../../shared/testing/synthetic-tool-id.builder.js";

const MARKETPLACE: MarketplaceToBuild = {
  name: "aidd",
  source: { kind: "local", path: "/source" },
  scope: "project",
};
const ROOT = "/project";

function setup(ensureBuilt = fakeEnsureBuiltMarketplace()) {
  const logger = new CapturingLogger();
  const execute = vi.spyOn(ensureBuilt, "execute");
  const command = new BuildMarketplaceForTool(ensureBuilt, logger, syntheticMixedCatalog(), {
    choices: { variant: async () => undefined, overrides: async () => undefined },
    locate: { execute: async () => ({ missing: "none" }) },
  });
  return { command, execute, logger };
}

describe("building a marketplace for a tool", () => {
  it("builds nothing for a tool that is not an AI tool", async () => {
    const { command, execute } = setup();

    await expect(
      command.execute({ toolId: SYNTHETIC_IDE_TOOL, marketplace: MARKETPLACE, projectRoot: ROOT })
    ).resolves.toBeNull();

    expect(execute).not.toHaveBeenCalled();
  });
});

const RELEASED: MarketplaceToBuild = {
  name: FRAMEWORK_MARKETPLACE_NAME,
  source: remoteFrameworkSource(undefined, "v1.2.3"),
  scope: "user",
};
const HOSTED = { url: "https://example.test/catalogs.git", ref: "hosting-models-v1.2.3" };
/** A host whose profile hosts a catalog pinning anthropic's models. */
const HOSTING = syntheticConfig("hosting", ["anthropic"], { hostedVariant: "anthropic" });

/** A request from host registration, which can read what the host holds. */
const registering = (
  marketplace: MarketplaceToBuild,
  held: () => Promise<typeof HOSTED | undefined> = async () => undefined,
  toolId: ToolId = HOSTING.toolId
) => ({ toolId, marketplace, projectRoot: ROOT, held });

function hostedSetup(
  options: {
    provider?: string;
    overrides?: Record<string, string>;
    lookup?: HostedVariantLookup | "unreachable";
  } = {}
) {
  const ensureBuilt = fakeEnsureBuiltMarketplace();
  const execute = vi.spyOn(ensureBuilt, "execute");
  const logger = new CapturingLogger();
  const asked: unknown[] = [];
  const command = new BuildMarketplaceForTool(
    ensureBuilt,
    logger,
    syntheticMixedCatalog([HOSTING]),
    {
      choices: {
        variant: async () => options.provider,
        overrides: async () => options.overrides,
      },
      locate: {
        execute: async (request) => {
          asked.push(request);
          if (options.lookup === "unreachable") throw new Error("offline");
          return options.lookup ?? { found: HOSTED };
        },
      },
    }
  );
  return { command, execute, logger, asked };
}

describe("building the framework marketplace for a host on the preset its hosted catalog pins", () => {
  it("answers the hosted catalog at the release's variant tag and builds nothing", async () => {
    const { command, execute, asked } = hostedSetup({ provider: "anthropic" });

    expect(await command.execute(registering(RELEASED, async () => HOSTED))).toEqual(HOSTED);
    expect(asked).toEqual([{ tool: HOSTING.toolId, release: "v1.2.3", held: HOSTED }]);
    expect(execute).not.toHaveBeenCalled();
  });

  it("builds locally, naming the missing tag, when the release has no hosted catalog with models", async () => {
    const { command, execute, logger } = hostedSetup({
      provider: "anthropic",
      lookup: { missing: "hosting-models-v1.2.3" },
    });

    expect(typeof (await command.execute(registering(RELEASED)))).toBe("string");
    expect(execute).toHaveBeenCalledOnce();
    expect(logger.warnMessages).toEqual([expect.stringContaining("hosting-models-v1.2.3")]);
  });

  it("looks up and reports a release without hosted models once per host across the run", async () => {
    const { command, logger, asked } = hostedSetup({
      provider: "anthropic",
      lookup: { missing: "hosting-models-v1.2.3" },
    });

    await command.execute(registering(RELEASED));
    await command.execute(registering(RELEASED));

    expect(asked).toHaveLength(1);
    expect(logger.warnMessages).toHaveLength(1);
  });

  it("keeps what the host holds when the hosted remote cannot be reached", async () => {
    const { command, execute, logger } = hostedSetup({
      provider: "anthropic",
      lookup: "unreachable",
    });

    expect(await command.execute(registering(RELEASED))).toBeNull();
    expect(execute).not.toHaveBeenCalled();
    expect(logger.warnMessages).toHaveLength(1);
  });
});

describe("building the framework marketplace for a caller that registers nothing", () => {
  it("builds it locally, without asking the hosted remote", async () => {
    const { command, execute, asked } = hostedSetup({ provider: "anthropic" });

    expect(
      typeof (await command.execute({
        toolId: HOSTING.toolId,
        marketplace: RELEASED,
        projectRoot: ROOT,
      }))
    ).toBe("string");
    expect(execute).toHaveBeenCalledOnce();
    expect(asked).toEqual([]);
  });
});

describe("building the framework marketplace for a host the hosted catalog does not fit", () => {
  it.each<[string, Parameters<typeof hostedSetup>[0], MarketplaceToBuild]>([
    ["on no provider", {}, RELEASED],
    ["on tier overrides", { provider: "anthropic", overrides: { smart: "opus" } }, RELEASED],
    [
      "on a release it does not name",
      { provider: "anthropic" },
      { ...RELEASED, source: remoteFrameworkSource() },
    ],
    [
      "on a branch rather than a release",
      { provider: "anthropic" },
      { ...RELEASED, source: remoteFrameworkSource(undefined, "main") },
    ],
    [
      "from a local source",
      { provider: "anthropic" },
      { ...RELEASED, source: { kind: "local", path: "/framework" } },
    ],
    ["for another marketplace", { provider: "anthropic" }, { ...RELEASED, name: "other" }],
  ])("builds locally %s, without asking the hosted remote", async (_case, options, marketplace) => {
    const { command, execute, asked } = hostedSetup(options);

    expect(typeof (await command.execute(registering(marketplace)))).toBe("string");
    expect(execute).toHaveBeenCalledOnce();
    expect(asked).toEqual([]);
  });

  it("builds locally for a host that hosts no catalog with models", async () => {
    const { command, asked } = hostedSetup({ provider: "openai" });

    expect(
      typeof (await command.execute(registering(RELEASED, undefined, SECOND_SYNTHETIC_TOOL)))
    ).toBe("string");
    expect(asked).toEqual([]);
  });
});
