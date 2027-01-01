import { execFile } from "node:child_process";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SmolTomlCodec } from "../../src/contexts/tools/infrastructure/smol-toml-codec.adapter.js";
import { parseFrontmatter } from "../../src/shared/domain/markdown.js";
import type { AiToolId } from "../../src/shared/domain/tool.js";
import { catalogOf, registeredAiProfile } from "../shared/testing/catalog-of.builder.js";
import { createTestEnv } from "../shared/testing/cli-sandbox.builder.js";
import { REPOSITORY_ROOT } from "../shared/testing/repository-root.builder.js";

const run = promisify(execFile);
const TOML = new SmolTomlCodec();
/** The agent generator ships in a plugin that runs without the CLI, so it holds its own mapping. */
const WRITER = join(
  REPOSITORY_ROOT,
  "plugins/aidd-context/skills/06-agent-generate/scripts/write-agent.cjs"
);

const IDENTITY = { name: "scout", description: "Finds files. Use to locate code." };
const AGENTS = [
  { ...IDENTITY },
  { ...IDENTITY, model: "m" },
  { ...IDENTITY, effort: "high" },
  { ...IDENTITY, model: "m", effort: "high" },
  { ...IDENTITY, model: "m", effort: "high", tools: "Read, Bash" },
  { ...IDENTITY, tools: ["Read", "WebFetch", "Task", "mcp__github__get_issue", "NotebookEdit"] },
  { ...IDENTITY, disallowedTools: "Bash, Write" },
];

let project: string;
let cleanup: () => Promise<void>;

beforeEach(async () => {
  ({ projectDir: project, cleanup } = await createTestEnv("agent-writers"));
});

afterEach(async () => {
  await cleanup();
});

async function generated(tool: AiToolId, agent: Record<string, unknown>) {
  const input = join(project, "agent.json");
  await writeFile(input, JSON.stringify({ ...agent, body: "# Role\n\n# Behavior\n\n# Output\n" }));
  await run("node", [WRITER, "--project", project, "--tools", tool, "--input", input, "--force"]);
  const files = await readdir(project, { recursive: true });
  const written = files.find((file) => /scout(\.agent|[\\/]agent)?\.(md|toml)$/.test(file));
  if (written === undefined) throw new Error(`no agent written for ${tool}`);
  const content = await readFile(join(project, written), "utf8");
  return keysOf(content);
}

function installed(tool: AiToolId, agent: Record<string, unknown>) {
  const agents = registeredAiProfile(tool).section("agents");
  if (agents === null) throw new Error(`${tool} takes no agent`);
  return keysOf(agents.serialize(agents.convertFrontmatter({ ...agent }, "scout.md"), "Body.\n"));
}

function keysOf(content: string): Record<string, unknown> {
  if (content.startsWith("---")) return parseFrontmatter(content).frontmatter;
  const { developer_instructions: _body, ...keys } = TOML.parse(content);
  return keys;
}

describe("the agent generator and the CLI write the same keys for each host", () => {
  const hosts = catalogOf()
    .idsInCanonicalOrder("ai")
    .filter((id) => registeredAiProfile(id).section("agents") !== null);

  it.each(hosts)("%s", async (tool) => {
    for (const agent of AGENTS) {
      expect(await generated(tool, agent), JSON.stringify(agent)).toStrictEqual(
        installed(tool, agent)
      );
    }
  });
});
