import { describe, expect, it } from "vitest";
import { McpConfigPart } from "../../../../../src/contexts/tools/domain/sections/mcp-section.js";
import { SmolTomlCodec } from "../../../../../src/contexts/tools/infrastructure/smol-toml-codec.adapter.js";

const TOML = new SmolTomlCodec();

const sampleMcpJson = JSON.stringify({
  mcpServers: {
    "my-server": { command: "npx", args: ["my-package"] },
  },
});

describe("an mcp config part", () => {
  describe("when its config is transformed", () => {
    it("returns JSON as-is when format is json", () => {
      const cap = new McpConfigPart({ outputPath: ".claude/mcp.json", format: "json" });
      expect(cap.transform(sampleMcpJson)).toBe(sampleMcpJson);
    });

    it("converts JSON to TOML when format is toml", () => {
      const cap = new McpConfigPart({ outputPath: "config.toml", format: "toml", toml: TOML });
      const result = cap.transform(sampleMcpJson);
      expect(result).toContain("my-server");
      expect(result).not.toContain('"mcpServers"');
    });
  });

  describe("when compared with another part", () => {
    it("returns true for identical params", () => {
      const a = new McpConfigPart({ outputPath: ".mcp.json", format: "json" });
      const b = new McpConfigPart({ outputPath: ".mcp.json", format: "json" });
      expect(a.equals(b)).toBe(true);
    });

    it("returns false when outputPath differs", () => {
      const a = new McpConfigPart({ outputPath: ".mcp.json", format: "json" });
      const b = new McpConfigPart({ outputPath: "config.toml", format: "json" });
      expect(a.equals(b)).toBe(false);
    });

    it("returns false when format differs", () => {
      const a = new McpConfigPart({ outputPath: "config.toml", format: "json" });
      const b = new McpConfigPart({ outputPath: "config.toml", format: "toml", toml: TOML });
      expect(a.equals(b)).toBe(false);
    });
  });
});

describe("McpSection declarations", () => {
  it("is not equal to a capability that differs in mergeStrategy alone", () => {
    const base = { outputPath: ".mcp.json", format: "json" as const };
    const cap = new McpConfigPart({ ...base, mergeStrategy: "user-prime" });

    expect(cap.equals(new McpConfigPart({ ...base, mergeStrategy: "user-prime" }))).toBe(true);
    expect(cap.equals(new McpConfigPart({ ...base, mergeStrategy: "none" }))).toBe(false);
  });
});

describe("McpConfigPart fileOf", () => {
  it("writes the servers at the path resolved, the person's file winning by default", () => {
    const cap = new McpConfigPart({ outputPath: ".mcp.json", format: "json" });

    expect(cap.fileOf("{}")).toMatchObject({
      relativePath: ".mcp.json",
      mergeStrategy: "user-prime",
    });
    expect(
      cap.fileOf("{}", { relativePath: ".cursor/mcp.json", frameworkPath: "config/mcp.json" })
    ).toMatchObject({ relativePath: ".cursor/mcp.json", frameworkPath: "config/mcp.json" });
  });

  it("answers whether the framework's half is written over the person's", () => {
    const base = { outputPath: ".mcp.json", format: "json" as const };
    expect(
      new McpConfigPart({ ...base, mergeStrategy: "framework-prime" }).isFrameworkPrime()
    ).toBe(true);
    expect(new McpConfigPart(base).isFrameworkPrime()).toBe(false);
  });
});
