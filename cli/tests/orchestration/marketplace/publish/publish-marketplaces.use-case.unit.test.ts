import { describe, expect, it } from "vitest";
import { InvalidReleaseVersionError } from "../../../../src/contexts/distribution/contract/distribution.error.js";
import type { UnattendedGitCatalog } from "../../../../src/contexts/host-registration/contract/native-registration-spec.js";
import { PublishMarketplaces } from "../../../../src/orchestration/marketplace/publish/publish-marketplaces.use-case.js";
import type { PublishToolCatalogRequest } from "../../../../src/orchestration/marketplace/publish/publish-tool-catalog.use-case.js";
import {
  NoHostedCatalogToolError,
  ToolPublicationError,
} from "../../../../src/orchestration/orchestration.error.js";
import { catalogOf } from "../../../shared/testing/catalog-of.builder.js";
import { syntheticNativeTool } from "../../../shared/testing/synthetic-tool-id.builder.js";

const REQUEST = { release: "v1.2.0", sourceDir: "/src", remote: "https://example.test/c.git" };

const git = (catalogFormat: UnattendedGitCatalog["catalogFormat"]): UnattendedGitCatalog => ({
  ref: { form: "url-fragment" },
  catalogFormat,
  stateVariables: [],
});

const marketplace = { buildsMarketplace: true } as const;
const HOSTED_A = syntheticNativeTool(
  "synthetica",
  { unattendedGitCatalog: git("typed-source") },
  { ...marketplace, catalogue: "a/catalog.json", manifestFile: "a/plugin.json" }
);
const HOSTED_B = syntheticNativeTool(
  "syntheticb",
  { unattendedGitCatalog: git("local-source") },
  marketplace
);
/** Adds a Git catalog but builds no marketplace to serve. */
const FILES_ONLY = syntheticNativeTool("syntheticc", { unattendedGitCatalog: git("typed-source") });
/** Builds a marketplace but its host needs a login to add a Git catalog. */
const NEEDS_LOGIN = syntheticNativeTool("syntheticd", {}, marketplace);

function publishing(failures: Record<string, unknown> = {}) {
  const asked: PublishToolCatalogRequest[] = [];
  const tools = catalogOf([HOSTED_A, FILES_ONLY, HOSTED_B, NEEDS_LOGIN]);
  const useCase = new PublishMarketplaces(tools, {
    execute: async (request) => {
      asked.push(request);
      if (failures[request.tool] !== undefined) throw failures[request.tool];
      return { outcome: "advanced" };
    },
  });
  return { useCase, asked, tools };
}

describe("publishing the marketplace of every hosted tool", () => {
  it("publishes the tools whose profile adds a Git catalog unattended and builds a marketplace", async () => {
    const { useCase, asked } = publishing();

    const result = await useCase.execute(REQUEST);

    expect(asked.map(({ tool, catalog }) => [tool, catalog.format])).toEqual([
      [HOSTED_A.toolId, "typed-source"],
      [HOSTED_B.toolId, "local-source"],
    ]);
    expect(result).toEqual({
      tools: [
        { tool: HOSTED_A.toolId, status: "advanced" },
        { tool: HOSTED_B.toolId, status: "advanced" },
      ],
      failedCount: 0,
    });
  });

  it("hands each tool its catalog and manifest paths from its own profile", async () => {
    const { useCase, asked } = publishing();

    await useCase.execute(REQUEST);

    expect(asked.map(({ catalog }) => [catalog.file, catalog.pluginManifestFile])).toEqual([
      ["a/catalog.json", "a/plugin.json"],
      [".plugin/marketplace.json", ".plugin/plugin.json"],
    ]);
  });

  it("leaves the others published when one tool fails, and says how far it got", async () => {
    const cause = new Error("verify failed");
    const { useCase } = publishing({
      [HOSTED_A.toolId]: new ToolPublicationError("tagged", cause),
    });

    const result = await useCase.execute(REQUEST);

    expect(result.tools).toEqual([
      { tool: HOSTED_A.toolId, status: "failed", reached: "tagged", error: cause },
      { tool: HOSTED_B.toolId, status: "advanced" },
    ]);
    expect(result.failedCount).toBe(1);
  });

  it("reports a failure that is not a publication one as stopped before anything was built", async () => {
    const cause = new Error("staging refused");
    const { useCase } = publishing({ [HOSTED_B.toolId]: cause });

    const result = await useCase.execute(REQUEST);

    expect(result.tools[1]).toEqual({
      tool: HOSTED_B.toolId,
      status: "failed",
      reached: "started",
      error: cause,
    });
  });

  it("refuses a release that is no version before any tool is asked", async () => {
    const { useCase, asked } = publishing();

    await expect(useCase.execute({ ...REQUEST, release: "1.2.0" })).rejects.toThrow(
      expect.objectContaining({ code: new InvalidReleaseVersionError("1.2.0").code })
    );

    expect(asked).toEqual([]);
  });

  it("refuses to publish when no tool qualifies", async () => {
    const none = new PublishMarketplaces(catalogOf([FILES_ONLY, NEEDS_LOGIN]), {
      execute: async () => ({ outcome: "advanced" }),
    });

    await expect(none.execute(REQUEST)).rejects.toBeInstanceOf(NoHostedCatalogToolError);
  });
});
