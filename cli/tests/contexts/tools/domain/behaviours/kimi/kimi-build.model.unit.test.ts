import { describe, expect, it } from "vitest";
import { kimi } from "../../../../../../src/composition/tool-profiles/kimi.js";
import { present } from "../../../../../shared/testing/present.builder.js";

describe("building Kimi's flat contract", () => {
  it("ships no hooks, and says Kimi reads them from the user config or a local plugin, never a project", () => {
    const { hooks } = present(kimi.buildContracts.flat)().artifacts;

    expect(hooks).toEqual({
      supported: false,
      reason: expect.stringContaining("local plugin"),
    });
  });
});

const PRESENCE = {
  hasAgents: true,
  agentsList: ["reviewer.md"],
  skillsList: ["commit"],
  hasCommands: true,
  hasHooksJson: true,
  hooks: {
    SessionStart: [
      {
        hooks: [
          { type: "command", command: "node $" + "{CLAUDE_PLUGIN_ROOT}/hooks/memory.cjs load" },
          {
            type: "command",
            command: "node $" + "{CLAUDE_PLUGIN_ROOT}/hooks/slow.cjs",
            timeout: 20,
          },
        ],
      },
    ],
    UserPromptSubmit: [
      {
        matcher: "",
        hooks: [{ type: "command", command: "node $" + "{CLAUDE_PLUGIN_ROOT}/hooks/ask.cjs" }],
      },
    ],
    PreToolUse: [
      {
        matcher: "Write",
        hooks: [{ type: "command", command: "node $" + "{CLAUDE_PLUGIN_ROOT}/hooks/lock.cjs" }],
      },
    ],
  },
  hasMcpJson: true,
  mcpServers: {
    docs: { url: "https://example.com/mcp" },
    local: { command: "$" + "{CLAUDE_PLUGIN_ROOT}/bin/serve.js", args: ["--stdio"] },
  },
};

describe("building Kimi's plugin contract", () => {
  const contract = () => present(kimi.buildContracts.marketplace)();
  const synthesize = () => present(contract().synthesizeManifest ?? undefined);

  it("writes the manifest where Kimi reads it, with the source identity and no repository", () => {
    expect(contract().manifestFileRelative).toBe(".kimi-plugin/plugin.json");
    expect(
      synthesize()(
        { name: "aidd-test", version: "1.2.3", description: "d", repository: "https://x" },
        PRESENCE
      )
    ).toMatchObject({ name: "aidd-test", version: "1.2.3", description: "d" });
    expect(
      synthesize()({ name: "aidd-test", repository: "https://x" }, PRESENCE)
    ).not.toHaveProperty("repository");
  });

  it("names the skills folder with a ./ path, leaves agents to Kimi's discovery and carries the servers inline", () => {
    const manifest = synthesize()({ name: "aidd-test" }, PRESENCE);

    expect(manifest.skills).toBe("./skills/");
    expect(manifest).not.toHaveProperty("agents");
    expect(manifest.mcpServers).toEqual({
      docs: { url: "https://example.com/mcp" },
      local: { command: "./bin/serve.js", args: ["--stdio"] },
    });
  });

  it("names the commands folder with a ./ path only for a plugin holding commands", () => {
    expect([
      synthesize()({ name: "aidd-test" }, PRESENCE).commands,
      synthesize()({ name: "aidd-test" }, { ...PRESENCE, hasCommands: false }).commands,
    ]).toStrictEqual(["./commands/", undefined]);
  });

  it("carries a plugin's commands folder as it is, for Kimi to register", () => {
    const { commands } = contract().artifacts;

    expect(commands).toMatchObject({
      supported: true,
      source: { kind: "fullTree", srcDir: "commands" },
      placement: { kind: "relative" },
    });
  });

  it("names no skills and no servers for a plugin holding none", () => {
    const manifest = synthesize()(
      { name: "aidd-test" },
      {
        ...PRESENCE,
        skillsList: [],
        hasCommands: false,
        hasMcpJson: false,
        mcpServers: {},
        hooks: {},
      }
    );

    expect(manifest).toEqual({ name: "aidd-test" });
  });

  it("lists the hooks of the events Kimi fires inline, from the plugin root, with the four fields it takes", () => {
    expect(synthesize()({ name: "aidd-test" }, PRESENCE).hooks).toEqual([
      { event: "SessionStart", command: "node ./hooks/memory.cjs load" },
      { event: "SessionStart", command: "node ./hooks/slow.cjs", timeout: 20 },
      { event: "UserPromptSubmit", command: "node ./hooks/ask.cjs" },
    ]);
  });

  it("ships the plugin's hook scripts with Kimi's adapter in place of Claude Code's", () => {
    const { hooks } = contract().artifacts;
    const script = present(hooks.supported ? hooks.script : undefined);

    expect(script("hooks/lib/host.cjs", "claude's")).toContain('const HOST = "kimi";');
    expect(script("hooks/memory.cjs", "as shipped")).toBe("as shipped");
  });
});
