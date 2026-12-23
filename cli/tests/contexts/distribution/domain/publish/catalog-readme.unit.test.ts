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

const DEFAULT_README = `# AIDD plugins: \`claude\` catalog

## Add

\`\`\`shell
claude plugin marketplace add 'https://example.test/m.git#claude'
\`\`\`

Pin this release, \`claude-v1.2.0\`:

\`\`\`shell
claude plugin marketplace add 'https://example.test/m.git#claude-v1.2.0'
\`\`\`

## Plugins

| Plugin | What it does |
| --- | --- |
| \`aidd-dev\` | Plan and build. |
| \`aidd-vcs\` |  |
`;

describe("the readme of a hosted catalog", () => {
  it("names the catalog, adds it, pins it, quoting an argument a shell reads a comment in, and lists its plugins in order", () => {
    expect(catalogReadme(DEFAULT)).toBe(DEFAULT_README);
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

  it("lists the model each agent runs on after the plugins, for a model variant only", () => {
    const text = catalogReadme({
      ...DEFAULT,
      agentModels: [
        { agents: ["reviewer"], model: "opus" },
        { agents: ["explorer", "executor", "validator"], model: "haiku" },
      ],
    });

    expect(text).toBe(
      `${DEFAULT_README}\n## Models\n\n| Agents | Model |\n| --- | --- |\n| reviewer | \`opus\` |\n| explorer, executor, validator | \`haiku\` |\n`
    );
  });
});
