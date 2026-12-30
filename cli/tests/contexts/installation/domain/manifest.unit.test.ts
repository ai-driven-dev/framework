import { describe, expect, it } from "vitest";
import { Manifest } from "../../../../src/contexts/installation/domain/manifest.js";
import { RecordedPlugin } from "../../../../src/contexts/installation/domain/plugins/recorded-plugin.js";
import { FileHash } from "../../../../src/shared/domain/file-hash.js";
import { InstallationFile } from "../../../../src/shared/domain/installation-file.js";
import type { MergeFileEntry } from "../../../../src/shared/domain/merge.js";
import { resolveRegisteredToolId, TOOL } from "../../../shared/testing/registered-tools.builder.js";
import { saying } from "../../../shared/testing/saying.builder.js";

const makeHash = (hex: string): FileHash => new FileHash(hex.padEnd(32, "0"));

const makeFile = (path: string, hashHex: string): InstallationFile =>
  new InstallationFile({
    relativePath: path,
    content: "content",
    hash: makeHash(hashHex),
  });

const claudeFiles = [
  makeFile(".claude/agents/code-reviewer.md", "aabbcc"),
  makeFile(".claude/rules/naming.md", "ddeeff"),
];

describe("holding the tools an install recorded", () => {
  describe("adding a tool", () => {
    it("adds a new tool entry", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      expect(manifest.hasTool(TOOL.claude)).toBe(true);
    });
  });

  describe("removing a tool", () => {
    it("removes only the specified tool", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      manifest.addTool(TOOL.cursor, "3.0.0", [makeFile(".cursor/rules/naming.md", "445566")]);
      manifest.removeTool(TOOL.claude);
      expect(manifest.hasTool(TOOL.claude)).toBe(false);
      expect(manifest.hasTool(TOOL.cursor)).toBe(true);
    });

    it("aborts when removing a tool that is not installed", () => {
      const manifest = Manifest.create();
      expect(() => manifest.removeTool(TOOL.claude)).toThrow();
    });
  });

  describe("asking whether a tool is installed", () => {
    it("returns true when tool is installed", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      expect(manifest.hasTool(TOOL.claude)).toBe(true);
    });

    it("returns false when tool is not installed", () => {
      const manifest = Manifest.create();
      expect(manifest.hasTool(TOOL.claude)).toBe(false);
    });
  });

  describe("reading a tool's version", () => {
    it("returns version for installed tool", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      expect(manifest.getToolVersion(TOOL.claude)).toBe("3.0.0");
    });

    it("returns undefined for missing tool", () => {
      const manifest = Manifest.create();
      expect(manifest.getToolVersion(TOOL.claude)).toBeUndefined();
    });
  });

  describe("restamping the tools it holds", () => {
    it("restamps only a held tool under another version, keeping its files, and says it changed", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "1.0.0", claudeFiles);
      manifest.addTool(TOOL.opencode, "2.0.0", []);

      const changed = manifest.restampHeldTools([TOOL.claude, TOOL.opencode, TOOL.codex], "2.0.0");

      expect(changed).toBe(true);
      expect(manifest.getToolVersion(TOOL.claude)).toBe("2.0.0");
      expect(manifest.getToolFiles(TOOL.claude)).toHaveLength(claudeFiles.length);
      expect(manifest.hasTool(TOOL.codex)).toBe(false);
    });

    it("says nothing changed when every listed tool already carries the version", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "2.0.0", []);

      expect(manifest.restampHeldTools([TOOL.claude, TOOL.codex], "2.0.0")).toBe(false);
    });
  });

  describe("asking whether a file is tracked", () => {
    it("returns true for a file tracked by a tool", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      expect(manifest.isFileTracked(".claude/agents/code-reviewer.md")).toBe(true);
    });

    it("returns false for a file not in the manifest", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      expect(manifest.isFileTracked("some/unknown/file.md")).toBe(false);
    });
  });

  describe("finding the tool that owns a file", () => {
    const mergeFiles: MergeFileEntry[] = [
      {
        relativePath: ".mcp.json",
        sectionKey: "mcpServers",
        entries: { playwright: makeHash("aabb11"), github: makeHash("ccdd22") },
      },
    ];

    it("answers from the entries it holds, naming the keys of a merge file", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      manifest.updateToolMergeFiles(TOOL.claude, mergeFiles);

      expect(manifest.ownerOf(".mcp.json")).toStrictEqual({
        owner: "co-owned",
        keys: ["playwright", "github"],
      });
    });
  });

  describe("with merge files recorded", () => {
    const mergeFiles: MergeFileEntry[] = [
      {
        relativePath: ".mcp.json",
        sectionKey: "mcpServers",
        entries: {
          playwright: makeHash("aabb11"),
          github: makeHash("ccdd22"),
        },
      },
    ];

    it("addTool stores mergeFiles entries", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      manifest.updateToolMergeFiles(TOOL.claude, mergeFiles);
      expect(manifest.getMergeFiles(TOOL.claude)).toHaveLength(1);
      expect(manifest.getMergeFiles(TOOL.claude)[0].relativePath).toBe(".mcp.json");
    });

    it("getMergeFiles returns empty array for tool without merge files", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      expect(manifest.getMergeFiles(TOOL.claude)).toEqual([]);
    });

    it("getMergeFiles returns empty array for missing tool", () => {
      const manifest = Manifest.create();
      expect(manifest.getMergeFiles(TOOL.claude)).toEqual([]);
    });

    it("isFileTracked returns true for merge file paths", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      manifest.updateToolMergeFiles(TOOL.claude, mergeFiles);
      expect(manifest.isFileTracked(".mcp.json")).toBe(true);
    });

    it("serialization round-trip preserves mergeFiles", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      manifest.updateToolMergeFiles(TOOL.claude, mergeFiles);
      const restored = Manifest.fromJSON(manifest.toJSON(), resolveRegisteredToolId);
      const restoredMerge = restored.getMergeFiles(TOOL.claude);
      expect(restoredMerge).toHaveLength(1);
      expect(restoredMerge[0].relativePath).toBe(".mcp.json");
      expect(restoredMerge[0].sectionKey).toBe("mcpServers");
      expect(Object.keys(restoredMerge[0].entries)).toEqual(["playwright", "github"]);
      expect(restoredMerge[0].entries.playwright.value).toBe(`aabb11${"0".repeat(26)}`);
    });

    it("toJSON produces version 9", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      expect(manifest.toJSON().version).toBe(9);
    });
  });

  describe("replacing a tool's merge files", () => {
    it("updateToolMergeFiles replaces merge files without touching regular files", () => {
      const mergeEntry: MergeFileEntry = {
        relativePath: ".mcp.json",
        sectionKey: "mcpServers",
        entries: { playwright: makeHash("aabb") },
      };
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      manifest.updateToolMergeFiles(TOOL.claude, [mergeEntry]);
      const updatedMerge: MergeFileEntry = {
        relativePath: ".mcp.json",
        sectionKey: "mcpServers",
        entries: {},
      };
      manifest.updateToolMergeFiles(TOOL.claude, [updatedMerge]);
      expect(manifest.getMergeFiles(TOOL.claude)).toEqual([updatedMerge]);
      expect(manifest.getToolFiles(TOOL.claude)).toHaveLength(2);
    });

    it("updateToolMergeFiles throws for uninstalled tool", () => {
      const manifest = Manifest.create();
      expect(() => manifest.updateToolMergeFiles(TOOL.claude, [])).toThrow(saying(/not installed/));
    });
  });

  describe("recording a file's hash", () => {
    it("updates the hash when the file is already tracked", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      manifest.recordFileHash(TOOL.claude, ".claude/agents/code-reviewer.md", makeHash("999999"));
      const tracked = manifest
        .getToolFiles(TOOL.claude)
        .find((f) => f.relativePath === ".claude/agents/code-reviewer.md");
      expect(tracked?.hash.value).toBe(makeHash("999999").value);
    });

    it("appends a new tracked file entry when the path is not yet tracked", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.codex, "3.0.0", []);
      manifest.recordFileHash(TOOL.codex, ".codex/config.json", makeHash("abcdef"));
      expect(manifest.isFileTracked(".codex/config.json")).toBe(true);
      const tracked = manifest
        .getToolFiles(TOOL.codex)
        .find((f) => f.relativePath === ".codex/config.json");
      expect(tracked?.hash.value).toBe(makeHash("abcdef").value);
    });

    it("keeps a merge-tracked path out of the tracked files, whatever hash is recorded for it", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", []);
      manifest.updateToolMergeFiles(TOOL.claude, [
        { relativePath: ".claude/settings.json", sectionKey: null, entries: {} },
      ]);
      manifest.recordFileHash(TOOL.claude, ".claude/settings.json", makeHash("abcdef"));
      expect(manifest.getToolFiles(TOOL.claude)).toStrictEqual([]);
    });

    it("is a no-op when the tool is not installed", () => {
      const manifest = Manifest.create();
      expect(() =>
        manifest.recordFileHash(TOOL.claude, ".claude/settings.json", makeHash("111111"))
      ).not.toThrow();
      expect(manifest.hasTool(TOOL.claude)).toBe(false);
    });
  });

  describe("a tool that is not installed", () => {
    it("has no tracked files", () => {
      expect(Manifest.create().getToolFiles(TOOL.claude)).toStrictEqual([]);
    });
  });

  describe("re-adding a tool, what it keeps", () => {
    it("replaces version and files, empties merge files, keeps plugins", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      manifest.updateToolMergeFiles(TOOL.claude, [
        { relativePath: ".mcp.json", sectionKey: "mcpServers", entries: {} },
      ]);
      manifest.addPlugin(
        TOOL.claude,
        RecordedPlugin.fromJSON({
          name: "aidd-context",
          source: { kind: "local", path: "/fixture" },
          version: "1.0.0",
          strict: false,
          files: {},
          scope: "project",
        })
      );

      manifest.addTool(TOOL.claude, "3.1.0", [makeFile(".claude/agents/new-agent.md", "112233")]);

      expect(manifest.getToolVersion(TOOL.claude)).toBe("3.1.0");
      expect(manifest.getToolFiles(TOOL.claude).map((f) => f.relativePath)).toStrictEqual([
        ".claude/agents/new-agent.md",
      ]);
      expect(manifest.getMergeFiles(TOOL.claude)).toStrictEqual([]);
      expect(manifest.getPlugins(TOOL.claude).map((p) => p.name)).toStrictEqual(["aidd-context"]);
    });
  });

  describe("a file an earlier release tracked whole, now co-owned", () => {
    it("is read as a merged file holding nothing recorded, the others untouched", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.cursor, "1.0.0", [
        new InstallationFile({
          relativePath: ".cursor/settings.json",
          content: "",
          hash: FileHash.of("a"),
        }),
        new InstallationFile({
          relativePath: ".cursor/run.js",
          content: "",
          hash: FileHash.of("b"),
        }),
      ]);

      manifest.adoptCoOwned((_, path) => path === ".cursor/settings.json");

      expect(manifest.getToolFiles(TOOL.cursor).map((f) => f.relativePath)).toStrictEqual([
        ".cursor/run.js",
      ]);
      expect(manifest.getMergeFiles(TOOL.cursor)).toStrictEqual([
        { relativePath: ".cursor/settings.json", sectionKey: null, entries: {} },
      ]);
    });
  });

  describe("listing the directories a tool installed into", () => {
    it("names each top-level directory a tracked file sits under, with its trailing slash", () => {
      const manifest = Manifest.create();
      manifest.addTool(TOOL.claude, "3.0.0", claudeFiles);
      manifest.addTool(TOOL.cursor, "1.0.0", [makeFile(".cursor/rules/b.mdc", "cc")]);

      expect([...manifest.getInstalledDirectories()]).toStrictEqual([".claude/", ".cursor/"]);
    });
  });
});
