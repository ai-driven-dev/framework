import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ProveUserScopeWithdrawals } from "../../../../../src/contexts/installation/application/clean/prove-user-scope-withdrawals.use-case.js";
import type { ToolRecords } from "../../../../../src/contexts/installation/contract/records/scope-records.js";
import {
  environmentReaderOf,
  NO_ENVIRONMENT,
} from "../../../../shared/testing/no-environment.fake.js";
import { TOOL } from "../../../../shared/testing/registered-tools.builder.js";
import { aManifest } from "../../testing/manifest.builder.js";
import { USER_SCOPE_HOME, userScopeParts } from "../../testing/user-scope-purge.builder.js";

function fixture(
  options: Parameters<typeof userScopeParts>[0] = {},
  readEnvironment = NO_ENVIRONMENT
) {
  const { deps, tools } = userScopeParts(options);
  const { userManifestRepo, claims, location, userScopePluginFiles } = deps;
  return {
    prove: new ProveUserScopeWithdrawals(
      {
        userManifestRepo,
        claims,
        location: { home: location.home, env: readEnvironment },
        userScopePluginFiles,
      },
      tools
    ),
  };
}

describe("proving a user-scope withdrawal is safe", () => {
  it("answers none when the machine has no manifest", async () => {
    await expect(fixture({ manifest: null }).prove.execute()).resolves.toEqual([]);
  });

  it("refuses while a tracked file escaped its user-scope boundary", async () => {
    const { prove } = fixture({ proven: ["a.md"] });

    await expect(prove.execute()).rejects.toThrow("User clean refused");
  });

  it("answers the host registration each tool recorded, with its claimed refs", async () => {
    const manifest = aManifest().withTool(TOOL.codex, []).build();
    const records: ToolRecords = new Map([
      [
        TOOL.codex,
        {
          binary: "codex",
          marketplaces: [],
          pluginRefs: ["p@c"],
          pluginClaims: [{ ref: "p@c", dependents: [] }],
        },
      ],
    ]);
    const { prove } = fixture({ manifest, records });

    const withdrawals = await prove.execute();

    expect(withdrawals.map((w) => [w.tool.toolId, w.claimedRefs])).toEqual([[TOOL.codex, ["p@c"]]]);
  });

  it("names the host plugin cache under the home it was given", async () => {
    const manifest = aManifest().withTool(TOOL.codex, []).build();
    const records: ToolRecords = new Map([
      [TOOL.codex, { binary: "codex", marketplaces: [], pluginRefs: [] }],
    ]);
    const { prove } = fixture({ manifest, records });

    const [withdrawal] = await prove.execute();

    expect(withdrawal?.cacheRoot).toBe(join(USER_SCOPE_HOME, ".codex", "plugins", "cache"));
  });

  it("names the host plugin cache under the directory the host's variable relocates it to", async () => {
    const manifest = aManifest().withTool(TOOL.claude, []).build();
    const records: ToolRecords = new Map([
      [TOOL.claude, { binary: "claude", marketplaces: [], pluginRefs: [] }],
    ]);
    const { prove } = fixture(
      { manifest, records },
      environmentReaderOf({ CLAUDE_CONFIG_DIR: "/sandbox/cfg" })
    );

    const [withdrawal] = await prove.execute();

    expect(withdrawal?.cacheRoot).toBe(join("/sandbox/cfg", "plugins", "cache"));
  });
});
