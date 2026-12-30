import { describe, expect, it } from "vitest";
import { parseFrontmatter } from "../../../../../src/shared/domain/markdown.js";
import { anEmptyContract } from "../../../../shared/testing/empty-build-contract.builder.js";
import { contractToolProfile } from "../../testing/contract-tool-profile.builder.js";
import {
  CLAUDE_ROOT_TOKEN,
  CODEX_ROOT_TOKEN,
  distOf,
  hookScriptContent,
  hooksDist,
  hooksManifestFor,
  installedPathsOf,
  makeFile,
  skillActionContent,
  skillAssetContent,
  skillDist,
  skillEntryContent,
  translator,
  treeOf,
} from "../../testing/engine-kit.builder.js";
import { flatPluginsStub } from "../../testing/flat-plugins-stub.builder.js";
import { claude, codex, cursor, opencode } from "../../testing/registered-profiles.builder.js";

describe("a plugin of one skill, its action and its asset", () => {
  it("lays the whole skill tree under the plugin directory claude expands, beside the manifest", () => {
    expect(installedPathsOf(claude, skillDist())).toEqual([
      ".claude/plugins/sample-plugin/.claude-plugin/plugin.json",
      ".claude/plugins/sample-plugin/skills/hello/SKILL.md",
      ".claude/plugins/sample-plugin/skills/hello/actions/run.md",
      ".claude/plugins/sample-plugin/skills/hello/reference.json",
    ]);
  });

  it("carries the skill's asset byte for byte, its plugin-root variable untranslated", () => {
    const tree = treeOf(codex, skillDist());
    expect(tree[".codex/plugins/sample-plugin/skills/hello/reference.json"]).toBe(
      skillAssetContent
    );
  });

  it("lays the tree at the project root, and no manifest, for a target whose plugins have no directory of their own", () => {
    expect(installedPathsOf(cursor, skillDist())).toEqual([
      "sample-plugin/skills/hello/SKILL.md",
      "sample-plugin/skills/hello/actions/run.md",
      "sample-plugin/skills/hello/reference.json",
    ]);
  });

  it("prefixes every skill folder with its plugin, prose and asset alike, for a flat target", () => {
    const { ".opencode/skills/sample-plugin-hello/SKILL.md": entry, ...rest } = treeOf(
      opencode,
      skillDist()
    );
    const expected = parseFrontmatter(skillEntryContent);
    expect(parseFrontmatter(entry)).toEqual({
      ...expected,
      frontmatter: { ...expected.frontmatter, name: "sample-plugin-hello" },
    });
    expect(rest).toEqual({
      ".opencode/skills/sample-plugin-hello/actions/run.md": skillActionContent,
      ".opencode/skills/sample-plugin-hello/reference.json": skillAssetContent,
    });
  });
});

describe("a skill's @ links", () => {
  const skills = [
    makeFile("skills/hello/SKILL.md", "See @./reference.json and @../commit/SKILL.md\n"),
    makeFile("skills/hello/reference.json", "{}\n"),
    makeFile("skills/commit/SKILL.md", "# Commit\n"),
  ];
  const bodyOf = (tree: Record<string, string>, path: string) => parseFrontmatter(tree[path]).body;

  it("writes them as markdown links to the file beside the skill, in a native tree", () => {
    expect(
      bodyOf(
        treeOf(claude, distOf([...skills], { skills })),
        ".claude/plugins/sample-plugin/skills/hello/SKILL.md"
      )
    ).toBe("See [reference.json](./reference.json) and [commit/SKILL.md](../commit/SKILL.md)\n");
  });

  it("writes them as markdown links to the file in the plugin's own namespace, in a flat tree", () => {
    expect(
      bodyOf(
        treeOf(opencode, distOf([...skills], { skills })),
        ".opencode/skills/sample-plugin-hello/SKILL.md"
      )
    ).toBe("See [reference.json](./reference.json) and [commit/SKILL.md](../commit/SKILL.md)\n");
  });
});

describe("a plugin's hooks", () => {
  it("puts the manifest where codex reads it, rewrites its plugin root, and keeps each script's own bytes", () => {
    expect(treeOf(codex, hooksDist())).toEqual({
      ".codex/plugins/sample-plugin/hooks/hooks.json": hooksManifestFor(CODEX_ROOT_TOKEN),
      ".codex/plugins/sample-plugin/hooks/lib/check.sh": hookScriptContent,
      ".codex/plugins/sample-plugin/.codex-plugin/plugin.json": `${JSON.stringify(
        { name: "sample-plugin", version: "1.0.0", hooks: "./hooks/hooks.json" },
        null,
        2
      )}\n`,
    });
  });

  it("delivers a flat target's scripts per plugin and no manifest", () => {
    expect(treeOf(opencode, hooksDist())).toEqual({
      ".opencode/hooks/sample-plugin/lib/check.sh": hookScriptContent,
    });
  });

  it("renames the loader's own module to the plugin, carrying its bytes", () => {
    const loaderModule = "export const plugin = () => {};\n";
    const tree = treeOf(opencode, hooksDist([makeFile("hooks/opencode-plugin.js", loaderModule)]));
    expect(tree).toEqual({
      ".opencode/hooks/sample-plugin/lib/check.sh": hookScriptContent,
      ".opencode/plugin/sample-plugin.js": loaderModule,
    });
  });
});

describe("a flat target that rewrites what it hosts", () => {
  const rewriting = contractToolProfile(opencode, {
    linkSyntax: [{ from: /SOURCE/g, to: "REWRITTEN" }],
  });

  it("rewrites a skill's prose and carries its asset as it is", () => {
    const skills = [
      makeFile("skills/hello/SKILL.md", "Read SOURCE.\n"),
      makeFile("skills/hello/reference.json", '{ "from": "SOURCE" }\n'),
    ];
    const { ".opencode/skills/sample-plugin-hello/SKILL.md": entry, ...rest } = treeOf(
      rewriting,
      distOf([...skills], { skills })
    );
    expect(parseFrontmatter(entry)).toEqual({
      frontmatter: { name: "sample-plugin-hello" },
      body: "Read REWRITTEN.\n",
    });
    expect(rest).toEqual({
      ".opencode/skills/sample-plugin-hello/reference.json": '{ "from": "SOURCE" }\n',
    });
  });
});

describe("a flat target whose loader is triggered by a generated bridge", () => {
  const bridged = contractToolProfile(opencode, {
    plugins: flatPluginsStub({
      namespacePrefix: "aidd-",
      hooks: { accepts: true },
    }),
    flatContract: anEmptyContract({
      artifacts: {
        ...anEmptyContract().artifacts,
        hooks: {
          supported: true,
          source: { kind: "hooksBundle", jsonPath: "hooks/hooks.json", scriptDir: "hooks" },
          placement: { kind: "hooks", scriptsDir: ".stub/hooks/" },
          skipHooksJson: true,
          hooksBridge: {
            generate: (raw, plugin) => ({
              content: raw.includes("PreToolUse") ? `bridge(${plugin}):${raw}` : null,
              warnings: [],
            }),
            dir: ".stub/plugin/",
            skipIfSourceHas: "own-plugin.js",
            warning: (reason: string) => reason,
          },
        },
      },
    }),
  });

  it("generates the bridge from the plugin's own hooks manifest", () => {
    expect(treeOf(bridged, hooksDist())).toEqual({
      ".stub/hooks/sample-plugin/lib/check.sh": hookScriptContent,
      ".stub/plugin/sample-plugin-hooks.js": `bridge(sample-plugin):${hooksManifestFor(CLAUDE_ROOT_TOKEN)}`,
    });
  });

  it("generates none for a plugin shipping its own", () => {
    const withOwn = hooksDist([
      makeFile("hooks/own-plugin.js", "export const plugin = () => {};\n"),
    ]);
    expect(Object.keys(treeOf(bridged, withOwn)).sort()).toEqual([
      ".stub/hooks/sample-plugin/lib/check.sh",
      ".stub/hooks/sample-plugin/own-plugin.js",
    ]);
  });

  it("names the hook paths it writes, the generated bridge among them", () => {
    expect([...translator.flatHookPaths(hooksDist(), bridged)].sort()).toEqual([
      ".stub/hooks/sample-plugin/lib/check.sh",
      ".stub/plugin/sample-plugin-hooks.js",
    ]);
  });

  it("names no bridge path for a plugin shipping its own", () => {
    const own = hooksDist([makeFile("hooks/own-plugin.js", "export const plugin = () => {};\n")]);

    expect([...translator.flatHookPaths(own, bridged)].sort()).toEqual([
      ".stub/hooks/sample-plugin/lib/check.sh",
      ".stub/hooks/sample-plugin/own-plugin.js",
    ]);
  });

  it("names no hook path for a tool that is not flat", () => {
    expect(translator.flatHookPaths(hooksDist(), claude).size).toBe(0);
  });

  it("generates none where the manifest names nothing the bridge maps", () => {
    const hooks = [
      makeFile("hooks/hooks.json", '{ "hooks": {} }'),
      makeFile("hooks/lib/check.sh", hookScriptContent),
    ];
    expect(treeOf(bridged, distOf([...hooks], { hooks }))).toEqual({
      ".stub/hooks/sample-plugin/lib/check.sh": hookScriptContent,
    });
  });

  it("generates none for a plugin shipping no hooks manifest at all", () => {
    const hooks = [makeFile("hooks/lib/check.sh", hookScriptContent)];
    expect(treeOf(bridged, distOf([...hooks], { hooks }))).toEqual({
      ".stub/hooks/sample-plugin/lib/check.sh": hookScriptContent,
    });
  });

  it("tells of an event the bridge leaves out, as a hooks component it skipped for the tool", () => {
    const leaving = contractToolProfile(opencode, {
      plugins: flatPluginsStub({ namespacePrefix: "aidd-", hooks: { accepts: true } }),
      flatContract: anEmptyContract({
        artifacts: {
          ...anEmptyContract().artifacts,
          hooks: {
            supported: true,
            source: { kind: "hooksBundle", jsonPath: "hooks/hooks.json", scriptDir: "hooks" },
            placement: { kind: "hooks", scriptsDir: ".stub/hooks/" },
            skipHooksJson: true,
            hooksBridge: {
              generate: (raw, plugin) => ({
                content: `bridge(${plugin}):${raw}`,
                warnings: ["unmapped event 'SessionEnd' skipped"],
              }),
              warning: (reason) => `stub: ${reason}`,
              dir: ".stub/plugin/",
              skipIfSourceHas: "own-plugin.js",
            },
          },
        },
      }),
    });

    expect(translator.translateWithComponentPaths(hooksDist(), leaving).skipped).toEqual([
      {
        pluginName: "sample-plugin",
        component: "hooks",
        toolId: "opencode",
        reason: "unmapped event 'SessionEnd' skipped",
      },
    ]);
  });
});
