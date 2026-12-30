import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { parseFrontmatter } from "../../../../src/shared/domain/markdown.js";
import { singlePluginSource } from "../../../composition/testing/single-plugin-source.builder.js";
import { createTestEnv } from "../../../shared/testing/cli-sandbox.builder.js";
import { runInProcess } from "../../../shared/testing/in-process-cli.builder.js";
import { readJson } from "../../testing/project-state.builder.js";

const PLUGIN = "aidd-orchestrator";
const AGENT = ".opencode/agents/aidd-orchestrator-reviewer.md";

let source: string;
let removeSource: () => Promise<void>;

beforeAll(async () => {
  ({ source, remove: removeSource } = await singlePluginSource(PLUGIN));
});

afterAll(async () => {
  await removeSource();
});

let project: string;
let home: string;
let cleanup: () => Promise<void>;

beforeEach(async () => {
  ({ projectDir: project, fakeHome: home, cleanup } = await createTestEnv("setup-provider"));
});

afterEach(async () => {
  await cleanup();
});

const aidd = (args: string[]) => runInProcess(args, { cwd: project, home });

async function fileExists(path: string): Promise<boolean> {
  return access(path).then(
    () => true,
    () => false
  );
}

const setupArgs = () => ["setup", "--source", "local", "--path", source, "--ide", "opencode"];
const INSTALL = ["--plugins", PLUGIN, "--yes"];

async function agentFrontmatter(): Promise<Record<string, unknown>> {
  return parseFrontmatter(await readFile(join(project, AGENT), "utf8")).frontmatter;
}

async function agentModel(): Promise<unknown> {
  return (await agentFrontmatter()).model;
}

/** The main session's model, in OpenCode's user config: never a file the project tracks. */
async function mainModel(): Promise<unknown> {
  const path = join(home, ".config", "opencode", "opencode.jsonc");
  if (!(await fileExists(path))) return undefined;
  const config = await readJson<{ model?: unknown }>(path);
  return config.model;
}

describe("aidd setup --provider on a project", () => {
  it("installs the agents with the provider's models, and undoes it", async () => {
    const setup = await aidd([...setupArgs(), ...INSTALL]);
    expect(setup.exitCode, setup.stderr).toBe(0);
    expect(await agentModel()).toBeUndefined();

    const set = await aidd([...setupArgs(), ...INSTALL, "--provider", "mistral"]);
    expect(set.exitCode, set.stderr).toBe(0);
    expect(await agentFrontmatter()).toMatchObject({
      model: "mistral/mistral-large-4",
      variant: "high",
    });
    expect(await mainModel()).toBe("mistral/mistral-large-4");
    expect(await readFile(join(project, "opencode.json"), "utf8")).not.toContain('"model"');
    expect(set.stdout).toContain("opencode reviewer: mistral/mistral-large-4 (high)");

    const unset = await aidd([...setupArgs(), ...INSTALL, "--provider", "none"]);
    expect(unset.exitCode, unset.stderr).toBe(0);
    expect(await agentModel()).toBeUndefined();
    expect(await mainModel()).toBeUndefined();
  });

  it("builds one tier on the model named by --model, warns of an id outside the table, and keeps it on rerun", async () => {
    const set = await aidd([
      ...setupArgs(),
      ...INSTALL,
      "--provider",
      "mistral",
      "--model",
      "smart=mistral-next",
    ]);
    expect(set.exitCode, set.stderr).toBe(0);
    expect(await agentFrontmatter()).toMatchObject({
      model: "mistral/mistral-next",
      variant: "high",
    });
    expect(set.stdout).toContain("opencode reviewer: mistral/mistral-next (high)");
    expect(set.stderr).toContain("mistral-next is no smart model in the table (mistral-large-4)");

    const kept = await aidd([...setupArgs(), ...INSTALL, "--agents-only"]);
    expect(kept.exitCode, kept.stderr).toBe(0);
    expect(await agentFrontmatter()).toMatchObject({
      model: "mistral/mistral-next",
      variant: "high",
    });

    const preset = await aidd([...setupArgs(), ...INSTALL, "--provider", "mistral"]);
    expect(preset.exitCode, preset.stderr).toBe(0);
    expect(await agentFrontmatter()).toMatchObject({
      model: "mistral/mistral-large-4",
      variant: "high",
    });
  });

  it("refuses a tier that is not one of the three, and changes nothing", async () => {
    const result = await aidd([
      ...setupArgs(),
      ...INSTALL,
      "--provider",
      "mistral",
      "--model",
      "fast=x",
    ]);

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('Unknown tier "fast". Use: light, standard, smart.');
    expect(await fileExists(join(project, AGENT))).toBe(false);
  });

  it("gives everything back with clean --global: main session, provider and machine-wide agents", async () => {
    const global = ["setup", "--global", "--source", "local", "--path", source];
    const set = await aidd([...global, "--ide", "opencode", ...INSTALL, "--provider", "mistral"]);
    expect(set.exitCode, set.stderr).toBe(0);
    expect(await mainModel()).toBe("mistral/mistral-large-4");

    const clean = await aidd(["clean", "--global", "--force"]);
    expect(clean.exitCode, clean.stderr).toBe(0);
    expect(clean.stdout).toContain("opencode main session: restored in");
    expect(await fileExists(join(home, ".config", "opencode", "opencode.jsonc"))).toBe(false);
    expect(await fileExists(join(home, ".config", "opencode", "agents"))).toBe(false);
  });

  it("refuses tier models for a host on no provider before writing anything", async () => {
    const result = await aidd([
      ...setupArgs(),
      ...INSTALL,
      "--provider",
      "none",
      "--model",
      "smart=x",
    ]);

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain(
      "opencode runs no provider, so its models cannot change. Name one with --provider."
    );
    expect(await fileExists(join(project, AGENT))).toBe(false);
    expect(await fileExists(join(project, ".opencode"))).toBe(false);
    expect(await fileExists(join(home, ".config", "aidd"))).toBe(false);
  });

  it("refuses a provider the IDE cannot run, and changes nothing", async () => {
    const result = await aidd([
      "setup",
      "--ide",
      "claude",
      "--plugins",
      "none",
      "--provider",
      "mistral",
    ]);

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('Provider "mistral" is not supported for "claude"');
    expect(await fileExists(join(project, ".claude"))).toBe(false);
  });
});
