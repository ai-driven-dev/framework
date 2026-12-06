import { describe, expect, it } from "vitest";
import {
  PublishToolCatalog,
  type PublishToolCatalogRequest,
} from "../../../../src/orchestration/marketplace/publish/publish-tool-catalog.use-case.js";
import { ToolPublicationFailure } from "../../../../src/orchestration/marketplace/publish/tool-publication.error.js";
import { SYNTHETIC_TOOL } from "../../../shared/testing/synthetic-tool-id.builder.js";

const REQUEST: PublishToolCatalogRequest = {
  tool: SYNTHETIC_TOOL,
  release: "v1.2.0",
  sourceDir: "/src",
  remote: "https://example.test/c.git",
  catalog: { file: "c.json", pluginManifestFile: "p.json", format: "typed-source" },
};

type Step = "build" | "tag" | "verify" | "advance" | "dispose";

/** The five collaborators over a shared journal; `failing` names the step that throws. */
function aRun(failing?: Step) {
  const journal: string[] = [];
  const calls: Record<string, unknown> = {};
  const step = <T>(name: Step, value: T) => {
    return async (input?: unknown): Promise<T> => {
      journal.push(name);
      calls[name] = input;
      if (failing === name) throw new Error(`${name} failed`);
      return value;
    };
  };
  const useCase = new PublishToolCatalog(
    { build: step("build", undefined) },
    async () => ({ path: "/stage", dispose: step("dispose", undefined) }),
    {
      execute: step("tag", {
        tag: "synthetic-v1.2.0",
        plugins: [{ plugin: "p", version: "3.0.0" }],
      }),
    },
    { execute: step("verify", undefined) },
    { execute: step("advance", { outcome: "advanced" as const }) }
  );
  return { useCase, journal, calls };
}

describe("publishing the release of one tool", () => {
  it("builds, tags, verifies, then advances, and clears its scratch directory", async () => {
    const { useCase, journal } = aRun();

    await expect(useCase.execute(REQUEST)).resolves.toEqual({ outcome: "advanced" });

    expect(journal).toEqual(["build", "tag", "verify", "advance", "dispose"]);
  });

  it("verifies the tag the release was served on, never the stable branch", async () => {
    const { useCase, calls } = aRun();

    await useCase.execute(REQUEST);

    expect(calls.verify).toMatchObject({
      tool: SYNTHETIC_TOOL,
      url: REQUEST.remote,
      ref: "synthetic-v1.2.0",
      plugins: [{ name: "p", version: "3.0.0" }],
    });
  });

  it("builds the default catalog with no provider and tags and advances it with no variant", async () => {
    const { useCase, calls } = aRun();

    await useCase.execute(REQUEST);

    expect(calls.build).not.toHaveProperty("provider");
    expect(calls.tag).not.toHaveProperty("variant");
    expect(calls.advance).not.toHaveProperty("variant");
  });

  it("builds a variant with its provider, then tags and advances it as the models channel", async () => {
    const { useCase, calls } = aRun();

    await useCase.execute({ ...REQUEST, variant: { provider: "anthropic" } });

    expect(calls.build).toMatchObject({ provider: "anthropic" });
    expect(calls.tag).toMatchObject({ variant: "models" });
    expect(calls.advance).toMatchObject({ variant: "models" });
  });

  it("verifies a variant with the marketplace name and the tag it was served on", async () => {
    const { useCase, calls } = aRun();

    await useCase.execute({ ...REQUEST, variant: { provider: "anthropic" } });

    expect(calls.verify).toMatchObject({ ref: "synthetic-v1.2.0", marketplace: "aidd-framework" });
  });

  it.each(["tag", "verify", "advance"])(
    "hands the redirect to the %s step, so a rehearsal never reaches the real remote",
    async (step) => {
      const { useCase, calls } = aRun();
      const redirect = { from: REQUEST.remote, to: "/bare.git" };

      await useCase.execute({ ...REQUEST, redirect });

      expect(calls[step]).toMatchObject({ redirect });
    }
  );

  it.each([
    ["build", "started", ["build", "dispose"]],
    ["tag", "started", ["build", "tag", "dispose"]],
    ["verify", "tagged", ["build", "tag", "verify", "dispose"]],
    ["advance", "verified", ["build", "tag", "verify", "advance", "dispose"]],
  ] as const)(
    "when %s fails, says it got as far as %s, runs nothing after it",
    async (failing, reached, journal) => {
      const run = aRun(failing);

      const error = await run.useCase.execute(REQUEST).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ToolPublicationFailure);
      expect(error).toMatchObject({ reached, cause: new Error(`${failing} failed`) });
      expect(run.journal).toEqual(journal);
    }
  );
});
