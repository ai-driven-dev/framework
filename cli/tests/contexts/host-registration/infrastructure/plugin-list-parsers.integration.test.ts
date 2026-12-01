import { describe, expect, it } from "vitest";
import { PLUGIN_LIST_PARSERS } from "../../../../src/contexts/host-registration/infrastructure/plugin-list-parsers.js";
import type { AiToolId } from "../../../../src/shared/domain/tool.js";
import { registeredAiConfig } from "../../../shared/testing/catalog-of.builder.js";
import { TOOL } from "../../../shared/testing/registered-tools.builder.js";
import { newestRecording } from "../testing/recorded-host.builder.js";

/** What a host's recorded `plugin list --json` parses to, with the layout its profile declares. */
function listed(tool: AiToolId, id: string) {
  const layout = registeredAiConfig(tool).nativeActivation()?.cliShape().pluginListLayout;
  if (layout === undefined) throw new Error(`${tool} declares no plugin list layout`);
  const step = newestRecording(tool).steps.find((candidate) => candidate.id === id);
  if (step === undefined) throw new Error(`no recorded step '${id}'`);
  return PLUGIN_LIST_PARSERS[layout](step.stdout);
}

describe("the plugin list each host printed, read with the layout its profile declares", () => {
  it("names each plugin by its ref and installed version, with claude's scope", () => {
    // Claude also lists its own built-in plugins, from a marketplace named `builtin`.
    const claude = listed(TOOL.claude, "plugin-list-after-refusal").filter((row) =>
      row.ref.endsWith("@mk-one")
    );
    expect(claude).toEqual([{ ref: "p@mk-one", enabled: true, scope: "local", version: "1.0.0" }]);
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
});

describe("a plugin row that states no usable version", () => {
  it.each([
    ["states none", '[{"id":"p@m","scope":"user","enabled":true}]'],
    ["states it as a number", '[{"id":"p@m","scope":"user","enabled":true,"version":1}]'],
  ])("is listed with no version when it %s", (_case, output) => {
    expect(PLUGIN_LIST_PARSERS["id-scope-rows"](output)).toStrictEqual([
      { ref: "p@m", enabled: true, scope: "user" },
    ]);
  });
});

describe("a plugin row that is not enabled", () => {
  it.each([
    ["id-scope-rows", '[{"id":"p@m","scope":"user","enabled":false}]', { scope: "user" }],
    ["installed-plugin-ids", '{"installed":[{"pluginId":"p@m","enabled":false}]}', {}],
  ] as const)("stays disabled in the %s layout", (layout, output, extra) => {
    expect(PLUGIN_LIST_PARSERS[layout](output)).toStrictEqual([
      { ref: "p@m", enabled: false, ...extra },
    ]);
  });
});
