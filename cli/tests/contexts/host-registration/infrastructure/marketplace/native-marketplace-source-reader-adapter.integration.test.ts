import { describe, expect, it, vi } from "vitest";
import { NativeMarketplaceSourceReaderAdapter } from "../../../../../src/contexts/host-registration/infrastructure/marketplace/native-marketplace-source-reader-adapter.js";
import { TOOL } from "../../../../shared/testing/registered-tools.builder.js";
import { listContractOf } from "../../testing/list-command-contract.builder.js";

const spawn = vi.hoisted(() => vi.fn());
vi.mock("node:child_process", () => ({ spawnSync: spawn }));

function result(stdout: string, status = 0, stderr = "") {
  return {
    pid: 1,
    output: [],
    stdout,
    stderr,
    status,
    signal: null,
    error: undefined,
  };
}

describe("native marketplace source reader", () => {
  it("reads Codex's effective configured source with the requesting project's CWD", async () => {
    spawn.mockReturnValue(
      result(
        JSON.stringify({
          marketplaces: [
            {
              name: "aidd-framework",
              root: "/home/.codex/plugins/marketplaces/aidd-framework",
              marketplaceSource: { sourceType: "local", source: "/project-a/.aidd/cache/built" },
            },
          ],
        })
      )
    );

    const reading = await new NativeMarketplaceSourceReaderAdapter(listContractOf(TOOL.codex)).read(
      "/project-b"
    );

    expect(spawn).toHaveBeenCalledWith(
      "codex",
      ["plugin", "marketplace", "list", "--json"],
      expect.objectContaining({ cwd: "/project-b", shell: false })
    );
    expect(reading.entries?.get("aidd-framework")).toEqual({
      kind: "effective-list",
      root: "/home/.codex/plugins/marketplaces/aidd-framework",
      sourceType: "local",
      source: "/project-a/.aidd/cache/built",
    });
  });

  it("gives a Git row the ref the host's config keeps for it, and none where it keeps none", async () => {
    const gitRow = (name: string) => ({
      name,
      root: `/home/.codex/.tmp/marketplaces/${name}`,
      marketplaceSource: { sourceType: "git", source: "https://example.test/catalogs.git" },
    });
    spawn.mockReturnValue(
      result(JSON.stringify({ marketplaces: [gitRow("pinned"), gitRow("other")] }))
    );
    const refs = {
      read: async () => ({
        location: "/home/.codex/config.toml",
        refs: new Map([["pinned", "codex-models-v1.2.3"]]),
      }),
    };

    const reading = await new NativeMarketplaceSourceReaderAdapter(
      listContractOf(TOOL.codex),
      refs
    ).read("/project-a");

    expect(reading.entries).toEqual(
      new Map([
        [
          "pinned",
          { kind: "git", source: "https://example.test/catalogs.git", ref: "codex-models-v1.2.3" },
        ],
        ["other", { kind: "git", source: "https://example.test/catalogs.git" }],
      ])
    );
  });

  it("leaves the sources unproven when the file holding the refs cannot be read", async () => {
    spawn.mockReturnValue(
      result(
        JSON.stringify({
          marketplaces: [
            {
              name: "pinned",
              root: "/home/.codex/.tmp/marketplaces/pinned",
              marketplaceSource: { sourceType: "git", source: "https://example.test/c.git" },
            },
          ],
        })
      )
    );
    const refs = {
      read: async () => ({ location: "/home/.codex/config.toml", unreadable: "invalid TOML" }),
    };

    const reading = await new NativeMarketplaceSourceReaderAdapter(
      listContractOf(TOOL.codex),
      refs
    ).read("/project-a");

    expect(reading.entries).toBeUndefined();
    expect(reading.unreadable).toContain("/home/.codex/config.toml");
    expect(reading.unreadable).toContain("invalid TOML");
  });

  it("proves an empty Codex host only from a valid structured empty list", async () => {
    spawn.mockReturnValue(result('{"marketplaces":[]}'));

    const reading = await new NativeMarketplaceSourceReaderAdapter(listContractOf(TOOL.codex)).read(
      "/project-a"
    );

    expect(reading.entries?.size).toBe(0);
    expect(reading.unreadable).toBeUndefined();
  });

  it("reads a named Codex row without configured source as local at its root", async () => {
    spawn.mockReturnValue(result('{"marketplaces":[{"name":"foreign","root":"/foreign/cache"}]}'));

    const reading = await new NativeMarketplaceSourceReaderAdapter(listContractOf(TOOL.codex)).read(
      "/project-a"
    );

    expect(reading.entries?.has("foreign")).toBe(true);
    expect(reading.entries?.get("foreign")).toEqual({
      kind: "effective-list",
      root: "/foreign/cache",
      sourceType: "local",
      source: "/foreign/cache",
    });
  });

  it("rejects unknown JSON shapes and duplicate host names without inferring absence", async () => {
    for (const output of [
      '{"plugins":[]}',
      '{"marketplaces":[{"name":"aidd-framework","root":7}]}',
      '{"marketplaces":[{"name":"aidd-framework","root":"/one"},{"name":"aidd-framework","root":"/two"}]}',
      "not JSON",
    ]) {
      spawn.mockReturnValue(result(output));

      const reading = await new NativeMarketplaceSourceReaderAdapter(
        listContractOf(TOOL.codex)
      ).read("/project-a");

      expect(reading.entries).toBeUndefined();
      expect(reading.unreadable).toContain("codex marketplace list");
    }
  });

  it.each([
    ["null listing", null],
    ["array listing", []],
    ["null catalogue", { marketplaces: null }],
    ["object catalogue", { marketplaces: {} }],
    ["null row", { marketplaces: [null] }],
    ["array row", { marketplaces: [[]] }],
    ["missing name", { marketplaces: [{ root: "/cache" }] }],
    ["numeric name", { marketplaces: [{ name: 7, root: "/cache" }] }],
    ["empty name", { marketplaces: [{ name: "", root: "/cache" }] }],
    ["missing root", { marketplaces: [{ name: "foreign" }] }],
    ["empty root", { marketplaces: [{ name: "foreign", root: "" }] }],
  ])("keeps Codex provenance unreadable for a %s", async (_name, payload) => {
    spawn.mockReturnValue(result(JSON.stringify(payload)));

    const reading = await new NativeMarketplaceSourceReaderAdapter(listContractOf(TOOL.codex)).read(
      "/project-a"
    );

    expect(reading.entries).toBeUndefined();
    expect(reading.unreadable).toContain("codex marketplace list could not prove a source");
  });

  it.each([
    ["null source", null],
    ["array source", []],
    ["missing source type", { source: "/owned" }],
    ["numeric source type", { sourceType: 7, source: "/owned" }],
    ["empty source type", { sourceType: "", source: "/owned" }],
    ["missing source path", { sourceType: "local" }],
    ["numeric source path", { sourceType: "local", source: 7 }],
    ["empty source path", { sourceType: "local", source: "" }],
  ])("does not accept a Codex cache root as proof of a %s", async (_name, source) => {
    spawn.mockReturnValue(
      result(
        JSON.stringify({
          marketplaces: [{ name: "foreign", root: "/owned/cache", marketplaceSource: source }],
        })
      )
    );

    const reading = await new NativeMarketplaceSourceReaderAdapter(listContractOf(TOOL.codex)).read(
      "/project-a"
    );

    expect(reading.entries).toBeUndefined();
    expect(reading.unreadable).toContain("codex marketplace list could not prove a source");
  });

  it("rejects the whole Codex listing when a later row has no proven source shape", async () => {
    spawn.mockReturnValue(
      result(
        JSON.stringify({
          marketplaces: [
            {
              name: "owned",
              root: "/owned/cache",
              marketplaceSource: { sourceType: "local", source: "/owned/source" },
            },
            { name: "foreign", root: "/foreign/cache", marketplaceSource: null },
          ],
        })
      )
    );

    const reading = await new NativeMarketplaceSourceReaderAdapter(listContractOf(TOOL.codex)).read(
      "/project-a"
    );

    expect(reading.entries).toBeUndefined();
    expect(reading.unreadable).toContain("codex marketplace list could not prove a source");
  });

  it.each([
    ['{"plugins":[]}', "unexpected Codex JSON shape"],
    ['{"marketplaces":[{"name":"","root":"/cache"}]}', "ambiguous Codex marketplace JSON row"],
    [
      '{"marketplaces":[{"name":"foreign","root":"/cache","marketplaceSource":null}]}',
      "unproven Codex marketplace source shape",
    ],
  ])("identifies the provenance repair needed for %s", async (output, diagnosis) => {
    spawn.mockReturnValue(result(output));

    const reading = await new NativeMarketplaceSourceReaderAdapter(listContractOf(TOOL.codex)).read(
      "/project-a"
    );

    expect(reading.entries).toBeUndefined();
    expect(reading.unreadable).toBe(
      `codex marketplace list could not prove a source: ${diagnosis}`
    );
  });

  it("gives an actionable Codex diagnostic without treating a failed listing as absence", async () => {
    spawn.mockReturnValue(result("", 1, "permission denied"));

    const reading = await new NativeMarketplaceSourceReaderAdapter(listContractOf(TOOL.codex)).read(
      "/project-a"
    );

    expect(reading.entries).toBeUndefined();
    expect(reading.unreadable).toBe(
      "Codex marketplace list --json unavailable; inspect the host CLI and retry: permission denied"
    );
  });

  it("refuses Copilot 1.0.83's unsupported --json without a human-text fallback", async () => {
    spawn.mockReturnValue(result("", 1, "error: unknown option '--json'"));

    const reading = await new NativeMarketplaceSourceReaderAdapter(
      listContractOf(TOOL.copilot)
    ).read("/project-a");

    expect(spawn).toHaveBeenCalledWith(
      "copilot",
      ["plugin", "marketplace", "list", "--json"],
      expect.objectContaining({ cwd: "/project-a", shell: false })
    );
    expect(reading.entries).toBeUndefined();
    expect(reading.unreadable).toContain("marketplace list --json");
    expect(reading.unreadable).toContain("upgrade");
  });

  it("proves Copilot 1.0.98's local sources and leaves any other source unproven", async () => {
    spawn.mockReturnValue(
      result(
        JSON.stringify([
          { name: "aidd-framework", source: "Local: /home/.aidd/built/copilot", isDefault: false },
          { name: "awesome-copilot", source: "GitHub: github/awesome-copilot", isDefault: true },
        ])
      )
    );

    const reading = await new NativeMarketplaceSourceReaderAdapter(
      listContractOf(TOOL.copilot)
    ).read("/project-a");

    expect(reading.entries?.get("aidd-framework")).toEqual({
      kind: "effective-list",
      root: "/home/.aidd/built/copilot",
      sourceType: "local",
      source: "/home/.aidd/built/copilot",
    });
    expect(reading.entries?.has("awesome-copilot")).toBe(true);
    expect(reading.entries?.get("awesome-copilot")).toBeNull();
  });

  it.each([
    ['{"marketplaces":[]}'],
    ["[null]"],
    ['[{"source":"Local: /a"}]'],
    ['[{"name":"","source":"Local: /a"}]'],
    ['[{"name":"x"}]'],
    ['[{"name":"x","source":"Local: /a"},{"name":"x","source":"Local: /b"}]'],
  ])("refuses the Copilot listing %s rather than guess a source", async (stdout) => {
    spawn.mockReturnValue(result(stdout));

    const reading = await new NativeMarketplaceSourceReaderAdapter(
      listContractOf(TOOL.copilot)
    ).read("/project-a");

    expect(reading.entries).toBeUndefined();
    expect(reading.unreadable).toMatch(
      /^copilot marketplace list could not prove a source: .*Copilot/
    );
  });

  it("leaves a Copilot source reading just 'Local: ' unproven", async () => {
    spawn.mockReturnValue(result('[{"name":"x","source":"Local: "}]'));

    const reading = await new NativeMarketplaceSourceReaderAdapter(
      listContractOf(TOOL.copilot)
    ).read("/project-a");

    expect(reading.entries?.get("x")).toBeNull();
  });
});
