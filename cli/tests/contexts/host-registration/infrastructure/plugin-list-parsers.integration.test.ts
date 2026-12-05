import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  parsePluginList,
  refsDifferingFromCatalog,
} from "../../../../src/contexts/host-registration/infrastructure/plugin-list-parsers.js";
import type { AiToolId } from "../../../../src/shared/domain/tool.js";
import { registeredAiConfig } from "../../../shared/testing/catalog-of.builder.js";
import { TOOL } from "../../../shared/testing/registered-tools.builder.js";
import { removeTreeSync } from "../../../shared/testing/remove-tree.builder.js";
import { newestRecording } from "../testing/recorded-host.builder.js";

/** What a host's recorded `plugin list --json` parses to, with the layout its profile declares. */
function listed(tool: AiToolId, id: string) {
  return allListed(tool, id).filter((plugin) => !plugin.ref.endsWith("@builtin"));
}

function allListed(tool: AiToolId, id: string) {
  const layout = registeredAiConfig(tool).nativeActivation()?.cliShape().pluginListLayout;
  if (layout === undefined) throw new Error(`${tool} declares no plugin list layout`);
  const step = newestRecording(tool).steps.find((candidate) => candidate.id === id);
  if (step === undefined) throw new Error(`no recorded step '${id}'`);
  return parsePluginList(layout, step.stdout) ?? [];
}

describe("the plugin list each host printed, read with the layout its profile declares", () => {
  it("names each plugin by its ref and installed version, with claude's scope", () => {
    expect(listed(TOOL.claude, "plugin-list-after-refusal")).toEqual([
      {
        ref: "p@mk-one",
        enabled: true,
        scope: "local",
        version: "1.0.0",
        catalogVersion: "1.0.0",
        projectPath: "<proj>",
      },
    ]);
    expect(listed(TOOL.codex, "plugin-list")).toEqual([
      { ref: "p@cx-one", enabled: true, version: "1.0.0" },
    ]);
    expect(listed(TOOL.copilot, "plugin-list")).toEqual([
      { ref: "p@mk-one", enabled: true, version: "1.0.0" },
    ]);
  });

  it("keeps a plugin copilot uninstalled as disabled", () => {
    expect(listed(TOOL.copilot, "plugin-list-after-uninstall")).toEqual([
      { ref: "p@mk-one", enabled: false, version: "1.0.0" },
    ]);
  });

  it("names a plugin differing from its catalogue of a host with no scopes, whatever scope was asked", async () => {
    const listed = [{ ref: "p@m", enabled: true, version: "1.0.0", catalogVersion: "1.1.0" }];

    expect(await refsDifferingFromCatalog(listed, [], "/p")).toEqual(["p@m"]);
  });

  it("names the refs the host listed differing from their catalogue in the recorded claude list", async () => {
    const local = ["--scope", "local"];
    const ahead = allListed(TOOL.claude, "plugin-list-catalogue-ahead");

    expect(await refsDifferingFromCatalog(ahead, local, "<proj>")).toEqual(["p@mk-one"]);
    expect(await refsDifferingFromCatalog(ahead, local, "/another/project")).toEqual([]);
    expect(
      await refsDifferingFromCatalog(
        allListed(TOOL.claude, "plugin-list-after-update"),
        local,
        "<proj>"
      )
    ).toEqual([]);
  });

  describe("codex, whose list names the catalogue's plugin directory but not its version", () => {
    let dirs: string[] = [];
    afterEach(() => {
      for (const dir of dirs) removeTreeSync(dir);
      dirs = [];
    });

    /** The recorded codex list, its installed entry pointing at a plugin directory holding `catalogVersion`. */
    function listedOver(catalogVersion: string | undefined, source = "local") {
      const dir = mkdtempSync(join(tmpdir(), "aidd-codex-catalog-"));
      dirs.push(dir);
      if (catalogVersion !== undefined) {
        mkdirSync(join(dir, ".codex-plugin"));
        writeFileSync(
          join(dir, ".codex-plugin", "plugin.json"),
          JSON.stringify({ name: "p", version: catalogVersion })
        );
      }
      const step = newestRecording(TOOL.codex).steps.find(
        (s) => s.id === "plugin-list-catalogue-ahead"
      );
      const recorded = JSON.parse(step?.stdout ?? "{}");
      recorded.installed[0].source = { source, path: dir };
      return parsePluginList(
        "installed-plugin-ids",
        JSON.stringify(recorded),
        ".codex-plugin/plugin.json"
      );
    }

    it("reads the catalogue's version from the plugin manifest it names", () => {
      expect(listedOver("1.1.0")).toEqual([
        { ref: "p@cx-one", enabled: true, version: "1.0.0", catalogVersion: "1.1.0" },
      ]);
    });

    it("names no catalogue version when the manifest is missing, and none for a marketplace sourced from git", () => {
      expect(listedOver(undefined)).toEqual([{ ref: "p@cx-one", enabled: true, version: "1.0.0" }]);
      expect(listedOver("1.1.0", "git")).toEqual([
        { ref: "p@cx-one", enabled: true, version: "1.0.0" },
      ]);
    });
  });
});

describe("a plugin row that states no usable version", () => {
  it.each([
    ["states none", '[{"id":"p@m","scope":"user","enabled":true}]'],
    ["states it as a number", '[{"id":"p@m","scope":"user","enabled":true,"version":1}]'],
  ])("is listed with no version when it %s", (_case, output) => {
    expect(parsePluginList("id-scope-rows", output)).toStrictEqual([
      { ref: "p@m", enabled: true, scope: "user" },
    ]);
  });
});

describe("a plugin row that is not enabled", () => {
  it.each([
    ["id-scope-rows", '[{"id":"p@m","scope":"user","enabled":false}]', { scope: "user" }],
    ["installed-plugin-ids", '{"installed":[{"pluginId":"p@m","enabled":false}]}', {}],
  ] as const)("stays disabled in the %s layout", (layout, output, extra) => {
    expect(parsePluginList(layout, output)).toStrictEqual([
      { ref: "p@m", enabled: false, ...extra },
    ]);
  });
});
