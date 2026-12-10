import { describe, expect, it } from "vitest";
import {
  buildSharedCatalogEntry,
  buildSharedEntry,
  buildSharedMarketplace,
  type EntrySource,
  resolveDescription,
  resolveVersion,
  synthesizeSharedManifest,
} from "../../../../src/contexts/tools/domain/marketplace-catalog.js";
import type { PluginPresence } from "../../../../src/shared/domain/materialization/plugin-presence.js";
import { InvalidSourceMarketplaceError } from "../../../../src/shared/domain/shared.error.js";
import { InMemoryFileAdapter } from "../../../shared/testing/in-memory-file-adapter.fake.js";

const EMPTY_PRESENCE: PluginPresence = {
  hasAgents: false,
  agentsList: [],
  skillsList: [],
  hasCommands: false,
  hasHooksJson: false,
  hooks: {},
  hasMcpJson: false,
  mcpServers: {},
};

const FULL_PRESENCE: PluginPresence = {
  hasAgents: true,
  agentsList: ["implementer.md", "planner.md", "reviewer.md"],
  skillsList: ["commit", "plan"],
  hasCommands: false,
  hasHooksJson: true,
  hooks: {},
  hasMcpJson: true,
  mcpServers: {},
};

const BASE_SOURCE = {
  name: "aidd-dev",
  description: "AI Driven Dev plugin",
  version: "1.2.3",
  author: "Baptiste",
  homepage: "https://example.com",
  repository: "https://github.com/ai-driven-dev/aidd",
  license: "MIT",
  keywords: ["ai", "dev"],
};

describe("synthesizing a plugin manifest", () => {
  describe("passthrough fields", () => {
    it("preserves name, description, version, author, homepage, repository, license, keywords", () => {
      const result = synthesizeSharedManifest(BASE_SOURCE, EMPTY_PRESENCE, {
        agentsField: true,
        hooksField: true,
      });
      expect(result.name).toBe("aidd-dev");
      expect(result.description).toBe("AI Driven Dev plugin");
      expect(result.version).toBe("1.2.3");
      expect(result.author).toBe("Baptiste");
      expect(result.homepage).toBe("https://example.com");
      expect(result.repository).toBe("https://github.com/ai-driven-dev/aidd");
      expect(result.license).toBe("MIT");
      expect(result.keywords).toEqual(["ai", "dev"]);
    });

    it("omits fields absent from source", () => {
      const result = synthesizeSharedManifest({ name: "test" }, EMPTY_PRESENCE, {
        agentsField: true,
        hooksField: true,
      });
      expect(result.description).toBeUndefined();
      expect(result.version).toBeUndefined();
      expect(result.author).toBeUndefined();
    });
  });

  describe("agents field", () => {
    it("includes agents as ./agents/*.md file paths when agentsField:true and agents present", () => {
      const result = synthesizeSharedManifest(BASE_SOURCE, FULL_PRESENCE, {
        agentsField: true,
        hooksField: true,
      });
      expect(result.agents).toEqual([
        "./agents/implementer.md",
        "./agents/planner.md",
        "./agents/reviewer.md",
      ]);
    });

    it("omits agents when agentsField:true but no agents present", () => {
      const result = synthesizeSharedManifest(BASE_SOURCE, EMPTY_PRESENCE, {
        agentsField: true,
        hooksField: true,
      });
      expect(result.agents).toBeUndefined();
    });

    it("omits agents when agentsField:false even if hasAgents:true", () => {
      const result = synthesizeSharedManifest(BASE_SOURCE, FULL_PRESENCE, {
        agentsField: false,
        hooksField: true,
      });
      expect(result.agents).toBeUndefined();
    });
  });

  describe("commands field", () => {
    const WITH_COMMANDS = { ...FULL_PRESENCE, hasCommands: true };

    it("names ./commands/ when commandsField:true and commands present", () => {
      const result = synthesizeSharedManifest(BASE_SOURCE, WITH_COMMANDS, {
        agentsField: true,
        hooksField: true,
        commandsField: true,
      });
      expect(result.commands).toBe("./commands/");
    });

    it("omits commands when commandsField:true but none present, or when commandsField is unset", () => {
      const opts = { agentsField: true, hooksField: true };
      expect([
        synthesizeSharedManifest(BASE_SOURCE, FULL_PRESENCE, { ...opts, commandsField: true })
          .commands,
        synthesizeSharedManifest(BASE_SOURCE, WITH_COMMANDS, opts).commands,
      ]).toStrictEqual([undefined, undefined]);
    });
  });

  describe("conditional fields", () => {
    it("includes skills array when skillsList is non-empty", () => {
      const result = synthesizeSharedManifest(BASE_SOURCE, FULL_PRESENCE, {
        agentsField: true,
        hooksField: true,
      });
      expect(result.skills).toEqual(["./skills/commit", "./skills/plan"]);
    });

    it("omits skills when skillsList is empty", () => {
      const result = synthesizeSharedManifest(BASE_SOURCE, EMPTY_PRESENCE, {
        agentsField: true,
        hooksField: true,
      });
      expect(result.skills).toBeUndefined();
    });

    it("includes hooks when hasHooksJson:true", () => {
      const result = synthesizeSharedManifest(BASE_SOURCE, FULL_PRESENCE, {
        agentsField: true,
        hooksField: true,
      });
      expect(result.hooks).toBe("./hooks/hooks.json");
    });

    it("omits hooks when hasHooksJson:false", () => {
      const result = synthesizeSharedManifest(BASE_SOURCE, EMPTY_PRESENCE, {
        agentsField: true,
        hooksField: true,
      });
      expect(result.hooks).toBeUndefined();
    });

    it("omits hooks when the tool loads that path by convention and refuses a manifest naming it", () => {
      const result = synthesizeSharedManifest(BASE_SOURCE, FULL_PRESENCE, {
        agentsField: true,
        hooksField: false,
      });

      expect(result.hooks).toBeUndefined();
    });

    it("includes mcpServers when hasMcpJson:true", () => {
      const result = synthesizeSharedManifest(BASE_SOURCE, FULL_PRESENCE, {
        agentsField: true,
        hooksField: true,
      });
      expect(result.mcpServers).toBe("./.mcp.json");
    });

    it("omits mcpServers when hasMcpJson:false", () => {
      const result = synthesizeSharedManifest(BASE_SOURCE, EMPTY_PRESENCE, {
        agentsField: true,
        hooksField: true,
      });
      expect(result.mcpServers).toBeUndefined();
    });
  });

  describe("manifestDir variants", () => {
    it("accepts .cursor-plugin as manifestDir (field set unchanged)", () => {
      const result = synthesizeSharedManifest(BASE_SOURCE, FULL_PRESENCE, {
        agentsField: true,
        hooksField: true,
      });
      expect(result.agents).toEqual([
        "./agents/implementer.md",
        "./agents/planner.md",
        "./agents/reviewer.md",
      ]);
      expect(result.name).toBe("aidd-dev");
    });

    it("accepts .plugin as manifestDir (field set unchanged)", () => {
      const result = synthesizeSharedManifest(BASE_SOURCE, FULL_PRESENCE, {
        agentsField: true,
        hooksField: true,
      });
      expect(result.agents).toEqual([
        "./agents/implementer.md",
        "./agents/planner.md",
        "./agents/reviewer.md",
      ]);
    });
  });

  describe("key insertion order", () => {
    it("emits keys in deterministic order: name, description, version, author, ..., agents, skills, hooks, mcpServers", () => {
      const result = synthesizeSharedManifest(BASE_SOURCE, FULL_PRESENCE, {
        agentsField: true,
        hooksField: true,
      });
      const keys = Object.keys(result);
      const agentsIdx = keys.indexOf("agents");
      const skillsIdx = keys.indexOf("skills");
      const hooksIdx = keys.indexOf("hooks");
      const mcpIdx = keys.indexOf("mcpServers");
      expect(agentsIdx).toBeLessThan(skillsIdx);
      expect(skillsIdx).toBeLessThan(hooksIdx);
      expect(hooksIdx).toBeLessThan(mcpIdx);
      expect(keys.indexOf("name")).toBe(0);
    });
  });
});

describe("building the shared marketplace", () => {
  const ENTRIES = [
    { name: "aidd-dev", source: "./plugins/aidd-dev", description: "Dev", version: "1.0.0" },
  ];

  it("emits name, plugins as required fields", () => {
    const result = buildSharedMarketplace(
      { name: "aidd-framework", owner: { name: "AIDD" } },
      ENTRIES
    );
    expect(result.name).toBe("aidd-framework");
    expect(result.plugins).toEqual(ENTRIES);
  });

  it("includes version and description when present", () => {
    const result = buildSharedMarketplace(
      { name: "aidd-fw", version: "2.0.0", description: "Full", owner: { name: "X" } },
      ENTRIES
    );
    expect(result.version).toBe("2.0.0");
    expect(result.description).toBe("Full");
  });

  it("omits version and description when absent", () => {
    const result = buildSharedMarketplace({ name: "fw", owner: { name: "X" } }, ENTRIES);
    expect(result.version).toBeUndefined();
    expect(result.description).toBeUndefined();
  });

  it("includes owner when present", () => {
    const owner = { name: "AIDD" };
    const result = buildSharedMarketplace({ name: "fw", owner }, ENTRIES);
    expect(result.owner).toEqual(owner);
  });
});

describe("building a shared catalog entry", () => {
  it("builds entry with name, source, description, version", () => {
    const entry = buildSharedCatalogEntry({
      name: "aidd-dev",
      description: "AI Dev plugin",
      version: "1.0.0",
      srcEntry: undefined,
    });
    expect(entry.name).toBe("aidd-dev");
    expect(entry.source).toBe("./plugins/aidd-dev");
    expect(entry.description).toBe("AI Dev plugin");
    expect(entry.version).toBe("1.0.0");
  });

  it("passes strict through, and recommended under metadata, where Claude Code does not warn", () => {
    const entry = buildSharedCatalogEntry({
      name: "aidd-dev",
      description: "desc",
      version: "1.0.0",
      srcEntry: {
        strict: true,
        metadata: { recommended: false },
      },
    });
    expect(entry.strict).toBe(true);
    expect(entry.metadata).toStrictEqual({ recommended: false });
    expect(entry).not.toHaveProperty("recommended");
  });

  it("omits strict and metadata when absent", () => {
    const entry = buildSharedCatalogEntry({
      name: "aidd-dev",
      description: "desc",
      version: "1.0.0",
      srcEntry: undefined,
    });
    expect(entry.strict).toBeUndefined();
    expect(entry.metadata).toBeUndefined();
  });

  it("only includes strict when it is boolean (not string/number)", () => {
    const entry = buildSharedCatalogEntry({
      name: "aidd-dev",
      description: "desc",
      version: "1.0.0",
      srcEntry: { strict: true },
    });
    expect(typeof entry.strict).toBe("boolean");
  });
});

describe("synthesizeSharedManifest, field by field", () => {
  const opts = { agentsField: true, hooksField: true };

  it("writes no key at all for a source declaring nothing", () => {
    expect(synthesizeSharedManifest({}, EMPTY_PRESENCE, opts)).toStrictEqual({});
  });

  it("keeps an author given as an object or a string, and drops one of any other type", () => {
    expect(synthesizeSharedManifest({ author: { name: "B" } }, EMPTY_PRESENCE, opts)).toStrictEqual(
      { author: { name: "B" } }
    );
    expect(synthesizeSharedManifest({ author: "B" }, EMPTY_PRESENCE, opts)).toStrictEqual({
      author: "B",
    });
    expect(synthesizeSharedManifest({ author: 7 }, EMPTY_PRESENCE, opts)).toStrictEqual({});
  });

  it("drops a name, description or version that is not a string", () => {
    expect(
      synthesizeSharedManifest({ name: 1, description: 2, version: 3 }, EMPTY_PRESENCE, opts)
    ).toStrictEqual({});
  });
});

describe("buildSharedMarketplace, field by field", () => {
  it("writes only the name and the plugins for a source declaring nothing else", () => {
    expect(buildSharedMarketplace({ name: "m" }, [])).toStrictEqual({
      name: "m",
      plugins: [],
    });
  });
});

describe("resolving a catalog entry's version and description", () => {
  const MANIFEST = "/out/plugins/p/.claude-plugin/plugin.json";
  const source = (fs: InMemoryFileAdapter, srcEntry: EntrySource["srcEntry"]): EntrySource => ({
    fs,
    name: "p",
    srcEntry,
    outDir: "/out",
    outputManifestRelative: ".claude-plugin/plugin.json",
  });

  it("takes the marketplace entry's own version and description without opening the manifest", async () => {
    const fs = new InMemoryFileAdapter();

    expect(await resolveVersion(source(fs, { version: "9.9.9" }))).toBe("9.9.9");
    expect(await resolveDescription(source(fs, { description: "from entry" }))).toBe("from entry");
  });

  it("falls back to the built manifest, and names what is missing when neither side has it", async () => {
    const fs = new InMemoryFileAdapter({
      [MANIFEST]: JSON.stringify({ version: "1.0.0", description: "" }),
    });

    expect(await resolveVersion(source(fs, undefined))).toBe("1.0.0");
    await expect(resolveDescription(source(fs, {}))).rejects.toThrow(
      new InvalidSourceMarketplaceError(
        "plugin 'p' has no description in marketplace entry or plugin.json"
      )
    );
    await expect(
      resolveVersion(source(new InMemoryFileAdapter({ [MANIFEST]: "{}" }), {}))
    ).rejects.toThrow(
      new InvalidSourceMarketplaceError(
        "plugin 'p' has no version in marketplace entry or plugin.json"
      )
    );
  });

  it("shapes the whole entry from both resolutions", async () => {
    const fs = new InMemoryFileAdapter({
      [MANIFEST]: JSON.stringify({ version: "1.0.0", description: "built" }),
    });

    expect(await buildSharedEntry(source(fs, { strict: true }))).toStrictEqual({
      name: "p",
      source: "./plugins/p",
      description: "built",
      version: "1.0.0",
      strict: true,
    });
  });
});
