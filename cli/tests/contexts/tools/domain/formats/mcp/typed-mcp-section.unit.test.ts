import { describe, expect, it } from "vitest";
import {
  collectTypedMcp,
  toTypedMcpSection,
} from "../../../../../../src/contexts/tools/domain/formats/mcp/typed-mcp-section.js";
import { saying } from "../../../../../shared/testing/saying.builder.js";

describe("turning an mcp server into a typed one", () => {
  it("turns a command server into a local one, its arguments folded into the command line", () => {
    const converted = toTypedMcpSection(
      JSON.stringify({
        mcpServers: { context: { command: "npx", args: ["-y", "server"], env: { KEY: "v" } } },
      })
    );

    expect(JSON.parse(converted)).toStrictEqual({
      mcp: {
        context: {
          type: "local",
          command: ["npx", "-y", "server"],
          enabled: true,
          environment: { KEY: "v" },
        },
      },
    });
  });

  it("turns a url server into a remote one, and a disabled server into a disabled one", () => {
    const converted = toTypedMcpSection(
      JSON.stringify({ mcpServers: { hosted: { url: "https://example.test", disabled: true } } })
    );

    expect(JSON.parse(converted)).toStrictEqual({
      mcp: { hosted: { type: "remote", url: "https://example.test", enabled: false } },
    });
  });

  it("refuses a server that names neither a command nor a url", () => {
    expect(() => toTypedMcpSection(JSON.stringify({ mcpServers: { broken: {} } }))).toThrow(
      expect.objectContaining({ serverName: "broken" })
    );
  });

  it.each([
    ["is not an object", null],
    ["gives arguments that are not a list of strings", { command: "npx", args: "-y" }],
    ["gives an environment whose values are not strings", { command: "npx", env: { KEY: 1 } }],
    ["gives a command that is not a string", { command: ["npx"] }],
  ])("refuses a server that %s, naming it", (_case, server) => {
    expect(() => toTypedMcpSection(JSON.stringify({ mcpServers: { db: server } }))).toThrow(
      expect.objectContaining({ serverName: "db" })
    );
  });

  it("refuses servers that are not keyed by name", () => {
    expect(() => toTypedMcpSection(JSON.stringify({ mcpServers: ["db"] }))).toThrow(
      saying("MCP config's mcpServers must be a JSON object")
    );
  });

  it("refuses a config that is not a JSON object", () => {
    expect(() => toTypedMcpSection("[]")).toThrow(saying("MCP config must be a JSON object"));
  });

  it("refuses a config that is null or a bare value", () => {
    expect(() => toTypedMcpSection("null")).toThrow(saying("MCP config must be a JSON object"));
    expect(() => toTypedMcpSection("42")).toThrow(saying("MCP config must be a JSON object"));
  });
});

describe("collecting the typed servers of built plugins", () => {
  it("gathers the typed servers of the built plugins that ship an mcp file, later plugins winning", () => {
    const raw = (command: string) => JSON.stringify({ mcpServers: { shared: { command } } });
    const mcp = new Map([
      ["alpha", raw("first")],
      ["gamma", raw("last")],
    ]);

    const collected = collectTypedMcp(["alpha", "beta", "gamma"], mcp);

    expect(collected).toStrictEqual({
      shared: { type: "local", command: ["last"], enabled: true },
    });
  });
});
