import { Command } from "commander";
import { describe, expect, it, vi } from "vitest";
import { bindOutput } from "../../../../src/presentation/controllers/menu/global-options.controller.js";
import { registerPublish } from "../../../../src/presentation/controllers/plugin/marketplace-publish.controller.js";
import { CapturingOutput } from "../../../shared/testing/capturing-output.fake.js";
import { parseToExit } from "../../../shared/testing/parse-to-exit.builder.js";
import { SYNTHETIC_TOOL } from "../../../shared/testing/synthetic-tool-id.builder.js";

function aProgram() {
  const output = new CapturingOutput();
  const execute = vi.fn(async () => ({
    tools: [{ tool: SYNTHETIC_TOOL, status: "advanced" as const }],
    failedCount: 0,
  }));
  const publishMarketplaces = vi.fn(() => ({ execute }));
  const program = new Command();
  program.option("--verbose").exitOverride();
  bindOutput(program, () => output);
  registerPublish(program, program.command("marketplace"), async () => ({
    publish: { publishMarketplaces },
  }));
  const run = (...args: string[]) =>
    parseToExit(program, ["node", "aidd", "marketplace", "publish", ...args]);
  return { run, execute, publishMarketplaces, output };
}

describe("aidd marketplace publish", () => {
  it("publishes the release of the project's sources to the remote it is given", async () => {
    const { run, execute, publishMarketplaces, output } = aProgram();

    await run("--release", "v1.0.0", "--remote", "https://example.test/c.git");

    expect(publishMarketplaces).toHaveBeenCalledWith({ redirect: undefined });
    expect(execute).toHaveBeenCalledWith({
      release: "v1.0.0",
      remote: "https://example.test/c.git",
      sourceDir: process.cwd(),
      redirect: undefined,
    });
    expect(output.at("success")).toEqual(["Published v1.0.0 for 1 tools."]);
  });

  it("reads the redirect as the path the remote is reached at, for the run and for the request", async () => {
    const { run, execute, publishMarketplaces } = aProgram();
    const redirect = { from: "https://example.test/c.git", to: "/tmp/bare.git" };

    await run(
      "--release",
      "v1.0.0",
      "--remote",
      redirect.from,
      "--redirect",
      redirect.to,
      "--source",
      "/src"
    );

    expect(publishMarketplaces).toHaveBeenCalledWith({ redirect });
    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ redirect, sourceDir: "/src" }));
  });

  it.each([
    ["--remote", ["--release", "v1.0.0"]],
    ["--release", ["--remote", "https://example.test/c.git"]],
  ])("refuses a run with no %s before any publication", async (missing, args) => {
    const { run, execute } = aProgram();

    await expect(run(...args)).rejects.toMatchObject({
      code: "commander.missingMandatoryOptionValue",
      message: expect.stringContaining(missing),
    });

    expect(execute).not.toHaveBeenCalled();
  });
});
