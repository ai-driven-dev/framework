import { describe, expect, it } from "vitest";
import { mcpJsonToToml } from "../../../../../../src/contexts/tools/domain/formats/mcp/mcp-format.js";
import { SmolTomlCodec } from "../../../../../../src/contexts/tools/infrastructure/smol-toml-codec.adapter.js";

const TOML = new SmolTomlCodec();

function mcpJson(servers: Record<string, unknown>): string {
  return JSON.stringify({ mcpServers: servers });
}

describe("converting mcp JSON to TOML", () => {
  describe("a stdio server", () => {
    it("carries its command alone when nothing else is declared", () => {
      expect(mcpJsonToToml(TOML, mcpJson({ fs: { command: "npx" } }))).toBe(
        '[mcp_servers.fs]\ncommand = "npx"\n'
      );
    });

    it("carries args, cwd, every universal field, and env as its own table", () => {
      const toml = mcpJsonToToml(
        TOML,
        mcpJson({
          fs: {
            command: "npx",
            args: ["-y", "x"],
            env: { A: "1" },
            cwd: "/w",
            startup_timeout_sec: 5,
            tool_timeout_sec: 9,
            enabled: true,
            required: false,
            enabled_tools: ["a"],
            disabled_tools: ["b"],
          },
        })
      );

      expect(toml).toBe(
        [
          "[mcp_servers.fs]",
          'command = "npx"',
          'args = [ "-y", "x" ]',
          'cwd = "/w"',
          "startup_timeout_sec = 5",
          "tool_timeout_sec = 9",
          "enabled = true",
          "required = false",
          'enabled_tools = [ "a" ]',
          'disabled_tools = [ "b" ]',
          "",
          "[mcp_servers.fs.env]",
          'A = "1"',
          "",
        ].join("\n")
      );
    });

    it("drops a field the source spells but Codex does not read", () => {
      expect(mcpJsonToToml(TOML, mcpJson({ fs: { command: "npx", type: "stdio" } }))).toBe(
        '[mcp_servers.fs]\ncommand = "npx"\n'
      );
    });
  });

  describe("an http server", () => {
    it("carries its url alone when nothing else is declared", () => {
      expect(mcpJsonToToml(TOML, mcpJson({ web: { url: "https://h" } }))).toBe(
        '[mcp_servers.web]\nurl = "https://h"\n'
      );
    });

    it("renames bearerTokenEnvVar to Codex's own spelling and keeps both header maps", () => {
      const toml = mcpJsonToToml(
        TOML,
        mcpJson({
          web: {
            url: "https://h",
            bearerTokenEnvVar: "T",
            http_headers: { X: "1" },
            env_http_headers: { Y: "Z" },
            tool_timeout_sec: 2,
          },
        })
      );

      expect(toml).toBe(
        [
          "[mcp_servers.web]",
          'url = "https://h"',
          'bearer_token_env_var = "T"',
          "tool_timeout_sec = 2",
          "",
          "[mcp_servers.web.http_headers]",
          'X = "1"',
          "",
          "[mcp_servers.web.env_http_headers]",
          'Y = "Z"',
          "",
        ].join("\n")
      );
    });

    it("carries every universal field an http server declares", () => {
      const toml = mcpJsonToToml(
        TOML,
        mcpJson({
          web: {
            url: "https://h",
            startup_timeout_sec: 1,
            enabled: false,
            required: true,
            enabled_tools: ["a"],
            disabled_tools: [],
          },
        })
      );

      expect(toml).toBe(
        [
          "[mcp_servers.web]",
          'url = "https://h"',
          "startup_timeout_sec = 1",
          "enabled = false",
          "required = true",
          'enabled_tools = [ "a" ]',
          "disabled_tools = []",
          "",
        ].join("\n")
      );
    });
  });

  it("emits an empty table for a server that is neither stdio nor http", () => {
    expect(mcpJsonToToml(TOML, mcpJson({ odd: { transport: "sse" } }))).toBe("[mcp_servers.odd]\n");
  });

  it("emits nothing when the source declares no server", () => {
    expect(mcpJsonToToml(TOML, mcpJson({}))).toBe("");
    expect(mcpJsonToToml(TOML, "{}")).toBe("");
  });
});
