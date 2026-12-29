import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { wireHostRegistration } from "../../src/composition/contexts/host-registration.js";
import { catalogOf } from "../shared/testing/catalog-of.builder.js";
import { NO_ENVIRONMENT } from "../shared/testing/no-environment.fake.js";
import { TOOL } from "../shared/testing/registered-tools.builder.js";
import { removeTree } from "../shared/testing/remove-tree.builder.js";

let home: string;

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "aidd-host-verify-wiring-"));
});

afterEach(async () => {
  await removeTree(home);
});

describe("the proof of an install from a Git catalog", () => {
  const previousPath = process.env.PATH;

  afterEach(() => {
    process.env.PATH = previousPath;
  });

  it("runs for the tools whose host takes a Git catalog with no login, and for no other", async () => {
    process.env.PATH = home;
    const tools = catalogOf();
    const { verifyCatalogInstall } = wireHostRegistration(tools, {
      home: () => home,
      env: NO_ENVIRONMENT,
    });

    const refused = await Promise.all(
      tools.inHelpOrder("ai").map(async (tool) => {
        const request = { tool, url: "u", ref: "r", marketplace: "m", plugins: [] };
        const error = await verifyCatalogInstall.execute(request).catch((thrown) => thrown);
        return [tool, error.code] as const;
      })
    );

    const hosted = refused.filter(([, code]) => code === "host-binary-missing");
    expect(hosted.map(([tool]) => tool).sort()).toStrictEqual(
      [TOOL.claude, TOOL.codex, TOOL.copilot].sort()
    );
    expect(new Set(refused.map(([, code]) => code))).toStrictEqual(
      new Set(["host-binary-missing", "unregistered-tool"])
    );
  });
});
