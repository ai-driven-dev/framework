import { describe, expect, it } from "vitest";
import type { PublishToolCatalogRequest } from "../../../../src/orchestration/marketplace/publish/publish-tool-catalog.use-case.js";
import { PublishToolCatalog } from "../../../../src/orchestration/marketplace/publish/publish-tool-catalog.use-case.js";
import { ToolPublicationError } from "../../../../src/orchestration/orchestration.error.js";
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
        outcome: "tagged",
        plugins: [{ plugin: "p", version: "3.0.0" }],
      }),
    },
    { execute: step("verify", { installed: [] }) },
    { execute: step("advance", { outcome: "advanced" as const }) }
  );
  return { useCase, journal, calls };
}

describe("publishing the release of one tool", () => {
  it("builds, tags, verifies, then advances, and clears its staging directory", async () => {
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

  it("hands the redirect to the verification, so a rehearsal never reaches the real remote", async () => {
    const { useCase, calls } = aRun();
    const redirect = { from: REQUEST.remote, to: "/bare.git" };

    await useCase.execute({ ...REQUEST, redirect });

    expect(calls.verify).toMatchObject({ redirect });
  });

  it.each([
    ["build", "started", ["build", "dispose"]],
    ["tag", "built", ["build", "tag", "dispose"]],
    ["verify", "tagged", ["build", "tag", "verify", "dispose"]],
    ["advance", "verified", ["build", "tag", "verify", "advance", "dispose"]],
  ] as const)(
    "when %s fails, says it got as far as %s, runs nothing after it",
    async (failing, reached, journal) => {
      const run = aRun(failing);

      const error = await run.useCase.execute(REQUEST).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ToolPublicationError);
      expect(error).toMatchObject({ reached, cause: new Error(`${failing} failed`) });
      expect(run.journal).toEqual(journal);
    }
  );
});
