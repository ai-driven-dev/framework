import { describe, expect, it } from "vitest";
import {
  type CatalogReadme,
  catalogReadme,
} from "../../../../../src/contexts/distribution/domain/publish/catalog-readme.js";

const DEFAULT: CatalogReadme = {
  channel: "claude",
  tag: "claude-v1.2.0",
  add: ["claude", "plugin", "marketplace", "add", "https://example.test/m.git#claude"],
  pin: ["claude", "plugin", "marketplace", "add", "https://example.test/m.git#claude-v1.2.0"],
  plugins: [{ name: "aidd-dev", description: "Plan and build." }, { name: "aidd-vcs" }],
};

describe("the readme of a hosted catalog", () => {
  it("names the catalog and the command that adds it, quoting an argument a shell reads a comment in", () => {
    const text = catalogReadme(DEFAULT);

    expect(text).toContain("# AIDD plugins: `claude` catalog");
    expect(text).toContain("claude plugin marketplace add 'https://example.test/m.git#claude'\n");
    expect(text).toContain(
      "claude plugin marketplace add 'https://example.test/m.git#claude-v1.2.0'"
    );
  });

  it("leaves an argument with no comment sign bare", () => {
    const text = catalogReadme({
      ...DEFAULT,
      add: [
        "codex",
        "plugin",
        "marketplace",
        "add",
        "https://example.test/m.git",
        "--ref",
        "codex",
      ],
    });

    expect(text).toContain("codex plugin marketplace add https://example.test/m.git --ref codex\n");
  });

  it("lists the plugins in the catalog's order, with their description when they have one", () => {
    const text = catalogReadme(DEFAULT);

    expect(text).toContain("| `aidd-dev` | Plan and build. |\n| `aidd-vcs` |  |");
  });

  it("lists no models for a default catalog", () => {
    expect(catalogReadme(DEFAULT)).not.toContain("## Models");
  });

  it("lists the model each agent runs on for a model variant", () => {
    const text = catalogReadme({
      ...DEFAULT,
      agentModels: [
        { agents: ["reviewer"], model: "opus" },
        { agents: ["explorer", "executor", "validator"], model: "haiku" },
      ],
    });

    expect(text).toContain(
      "## Models\n\n| Agents | Model |\n| --- | --- |\n| reviewer | `opus` |\n| explorer, executor, validator | `haiku` |\n"
    );
  });
});
