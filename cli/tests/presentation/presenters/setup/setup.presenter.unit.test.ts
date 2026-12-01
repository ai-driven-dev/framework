import { describe, expect, it } from "vitest";
import {
  printDetectedContext,
  printNextSteps,
  printSetupOutcome,
  printWelcomeBanner,
} from "../../../../src/presentation/presenters/setup/setup.presenter.js";
import { CapturingOutput } from "../../../shared/testing/capturing-output.fake.js";
import {
  SECOND_SYNTHETIC_TOOL,
  SYNTHETIC_TOOL,
} from "../../../shared/testing/synthetic-tool-id.builder.js";

const CLAUDE_INSTALLED = {
  toolId: SYNTHETIC_TOOL,
  fileCount: 2,
  files: [{ relativePath: "skills/plan.md" }, { relativePath: "skills/test.md" }],
  skipped: false,
  warnings: [],
};

describe("printing the welcome banner", () => {
  it("frames the run between two blank lines and names what it is about to wire", () => {
    const output = new CapturingOutput(false);

    printWelcomeBanner(output);

    expect(output.lines).toEqual([
      "",
      "AI-Driven Development setup",
      "Wires your AI tools, registers the framework marketplace, installs plugins.",
      "Press Ctrl-C any time to abort.",
      "",
    ]);
  });
});

describe("printing the next steps", () => {
  it("offers doctor first when something was installed", () => {
    const output = new CapturingOutput(false);

    printNextSteps(output, true);

    expect(output.lines).toEqual([
      "",
      "Next steps:",
      "  aidd doctor             # verify drift",
      "  aidd marketplace list   # see registered marketplaces",
      "  aidd plugin install     # add plugins",
      "  aidd --help             # explore commands",
    ]);
  });

  it("leaves doctor out when nothing was installed", () => {
    const output = new CapturingOutput(false);

    printNextSteps(output, false);

    expect(output.lines).toEqual([
      "",
      "Next steps:",
      "  aidd marketplace list   # see registered marketplaces",
      "  aidd plugin install     # add plugins",
      "  aidd --help             # explore commands",
    ]);
  });
});

describe("printing the detected context", () => {
  it("names what the project was detected as, ended by a full stop", () => {
    const output = new CapturingOutput(false);

    printDetectedContext(output, "a TypeScript project");

    expect(output.at("info")).toEqual(["Detected: a TypeScript project."]);
  });
});

describe("printing a setup outcome", () => {
  it("announces a first install as initialized", () => {
    const output = new CapturingOutput(false);

    printSetupOutcome(output, { kind: "initialized", install: { results: [] } }, false);

    expect(output.at("success")).toEqual(["Project initialized."]);
  });

  it("announces a repeat run as up to date, on the info channel", () => {
    const output = new CapturingOutput(false);

    printSetupOutcome(output, { kind: "up-to-date", install: { results: [] } }, false);

    expect(output.at("info")).toEqual(["Project is up to date."]);
    expect(output.at("success")).toEqual([]);
  });

  it("names, per tool, the plugins a machine-wide run installed, and nothing about the project", () => {
    const output = new CapturingOutput(false);

    printSetupOutcome(
      output,
      {
        kind: "initialized",
        install: { results: [] },
        globalPlugins: ["aidd-dev", "aidd-pm"],
        globalPluginsByTool: new Map([
          ["claude", ["aidd-dev", "aidd-pm"]],
          ["cursor", ["aidd-dev"]],
        ]),
      },
      false
    );

    expect(output.lines).toEqual([
      "Installed on claude for every project on this machine: aidd-dev, aidd-pm.",
      "Installed on cursor for every project on this machine: aidd-dev.",
    ]);
  });

  it("claims nothing when a machine-wide run asked for plugins and no tool holds one", () => {
    const output = new CapturingOutput(false);

    printSetupOutcome(
      output,
      {
        kind: "initialized",
        install: { results: [] },
        globalPlugins: ["aidd-dev"],
        globalPluginsByTool: new Map(),
      },
      false
    );

    expect(output.lines).toEqual([]);
  });

  it("says a machine-wide run with no plugin only registered the source", () => {
    const output = new CapturingOutput(false);

    printSetupOutcome(
      output,
      {
        kind: "up-to-date",
        install: { results: [] },
        globalPlugins: [],
        globalRegisteredOn: ["claude"],
      },
      false
    );

    expect(output.lines).toEqual(["Registered for every project on this machine."]);
  });

  it("claims no registration when no tool holds one", () => {
    const output = new CapturingOutput(false);

    printSetupOutcome(
      output,
      { kind: "up-to-date", install: { results: [] }, globalPlugins: [], globalRegisteredOn: [] },
      false
    );

    expect(output.lines).toEqual([]);
  });

  it("warns about a tool already installed rather than counting it as installed", () => {
    const output = new CapturingOutput(false);

    printSetupOutcome(
      output,
      {
        kind: "up-to-date",
        install: { results: [{ ...CLAUDE_INSTALLED, skipped: true }] },
      },
      false
    );

    expect(output.lines).toEqual(["Project is up to date.", "synthetic is already installed."]);
  });

  it("surfaces each installed tool's own warnings", () => {
    const output = new CapturingOutput(false);

    printSetupOutcome(
      output,
      {
        kind: "initialized",
        install: { results: [{ ...CLAUDE_INSTALLED, warnings: ["settings.json was merged"] }] },
      },
      false
    );

    expect(output.at("warn")).toEqual(["settings.json was merged"]);
  });

  it("counts one installed tool and its files", () => {
    const output = new CapturingOutput(false);

    printSetupOutcome(
      output,
      { kind: "initialized", install: { results: [CLAUDE_INSTALLED] } },
      false
    );

    expect(output.at("success")).toEqual(["Project initialized.", "Installed synthetic (2 files)"]);
    expect(output.at("debug")).toEqual([]);
  });

  it("names every installed tool and totals their files", () => {
    const output = new CapturingOutput(false);

    printSetupOutcome(
      output,
      {
        kind: "initialized",
        install: {
          results: [
            CLAUDE_INSTALLED,
            { ...CLAUDE_INSTALLED, toolId: SECOND_SYNTHETIC_TOOL, fileCount: 3, files: [] },
          ],
        },
      },
      false
    );

    expect(output.at("success")).toEqual([
      "Project initialized.",
      "Installed synthetic, syntheticb (5 files)",
    ]);
  });

  it("lists every written file only when verbose", () => {
    const output = new CapturingOutput(false);

    printSetupOutcome(
      output,
      { kind: "initialized", install: { results: [CLAUDE_INSTALLED] } },
      true
    );

    expect(output.at("debug")).toEqual([
      "Tool: synthetic",
      "  + skills/plan.md",
      "  + skills/test.md",
    ]);
  });
});
