import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestEnv, FRAMEWORK_PATH, runCli } from "../shared/testing/cli-sandbox.builder.js";

describe("a hook the user added to claude's settings file, through the built binary", () => {
  let test: Awaited<ReturnType<typeof createTestEnv>>;
  let settings: string;
  const run = (...args: string[]) => runCli(args, test.projectDir, test.fakeHome);
  const setup = () =>
    run(
      ...["setup", "--source", "local", "--path", FRAMEWORK_PATH],
      ...["--ai", "claude", "--plugins", "none", "--yes"]
    );
  const hook = async () => (await readFile(settings, "utf8")).includes("my-guard");

  beforeAll(async () => {
    test = await createTestEnv("user-hook-survives");
    settings = join(test.projectDir, ".claude", "settings.json");
    expect((await setup()).exitCode).toBe(0);
    const edited = JSON.parse(await readFile(settings, "utf8"));
    edited.hooks = { PreToolUse: [{ hooks: [{ type: "command", command: "echo my-guard" }] }] };
    await writeFile(settings, JSON.stringify(edited, null, 2));
  });
  afterAll(() => test.cleanup());

  it("survives a forced sync run before anything else", async () => {
    expect((await run("sync", "--force")).exitCode).toBe(0);
    expect(await hook()).toBe(true);
  });

  it("survives setup, update and a forced sync, in that order", async () => {
    expect((await setup()).exitCode).toBe(0);
    expect(await hook()).toBe(true);

    expect((await run("framework", "update")).exitCode).toBe(0);
    expect(await hook()).toBe(true);

    expect((await run("sync", "--force")).exitCode).toBe(0);
    expect(await hook()).toBe(true);
  });
});

describe.each([
  ["recorded by this version", false],
  ["recorded in a manifest written before settings were merge-tracked", true],
])("cleaning a project whose claude settings hold a user hook, %s", (_name, oldManifest) => {
  let test: Awaited<ReturnType<typeof createTestEnv>>;
  const run = (...args: string[]) => runCli(args, test.projectDir, test.fakeHome);

  beforeAll(async () => {
    test = await createTestEnv("clean-keeps-user-hook");
    const setup = await run(
      ...["setup", "--source", "local", "--path", FRAMEWORK_PATH],
      ...["--ai", "claude", "--plugins", "aidd-test", "--yes"]
    );
    expect(setup.exitCode, setup.stderr).toBe(0);
    const settings = join(test.projectDir, ".claude", "settings.json");
    const edited = JSON.parse(await readFile(settings, "utf8"));
    edited.hooks = { PreToolUse: [{ hooks: [{ type: "command", command: "echo my-guard" }] }] };
    edited.permissions.allow = ["Bash(echo mine)"];
    edited.permissions.deny.push("Read(./secrets/**)");
    await writeFile(settings, JSON.stringify(edited, null, 2));
    if (oldManifest) await trackAsRegularFileToo(test.projectDir, ".claude/settings.json");
  });
  afterAll(() => test.cleanup());

  it("removes only what aidd shipped, after an update that merged around the hook", async () => {
    expect((await run("framework", "update")).exitCode).toBe(0);

    const { exitCode, stderr } = await run("clean", "--force");

    expect(exitCode, stderr).toBe(0);
    const left = JSON.parse(
      await readFile(join(test.projectDir, ".claude", "settings.json"), "utf8")
    );
    expect(left.hooks.PreToolUse[0].hooks[0].command).toBe("echo my-guard");
    expect(left).not.toHaveProperty("respectGitignore");
    expect(left).not.toHaveProperty("enabledPlugins");
    expect(left.permissions).toStrictEqual({
      allow: ["Bash(echo mine)"],
      deny: ["Read(./secrets/**)"],
    });
  });
});

/** The dual shape an older release wrote: the path in both the regular and the merge list. */
async function trackAsRegularFileToo(projectDir: string, relativePath: string): Promise<void> {
  const path = join(projectDir, ".aidd", "manifest.json");
  const manifest = JSON.parse(await readFile(path, "utf8"));
  manifest.tools.claude.files.push({ relativePath, hash: "0".repeat(32) });
  await writeFile(path, JSON.stringify(manifest, null, 2));
}

describe("a settings file that is not valid JSON, through the built binary", () => {
  let test: Awaited<ReturnType<typeof createTestEnv>>;
  let settings: string;
  const run = (...args: string[]) => runCli(args, test.projectDir, test.fakeHome);

  beforeAll(async () => {
    test = await createTestEnv("invalid-settings-message");
    const setup = await run(
      ...["setup", "--source", "local", "--path", FRAMEWORK_PATH],
      ...["--ai", "claude", "--plugins", "aidd-test", "--yes"]
    );
    expect(setup.exitCode, setup.stderr).toBe(0);
    settings = join(test.projectDir, ".claude", "settings.json");
  });
  beforeEach(() => writeFile(settings, '{ "hooks": '));
  afterAll(() => test.cleanup());

  const explicit = (output: string) => {
    expect(output).toContain(`Cannot read ${settings}: not valid JSON (`);
    expect(output).toContain("Fix the file, or remove it, then run the command again.");
  };

  it("names the file and what to do when update meets it", async () => {
    const { stdout, stderr } = await run("framework", "update");

    explicit(stdout + stderr);
  });

  it("names the file and what to do when sync meets it, and leaves it byte-identical", async () => {
    const { exitCode, stdout, stderr } = await run("sync", "--force");

    expect(exitCode).not.toBe(0);
    explicit(stdout + stderr);
    expect(await readFile(settings, "utf8")).toBe('{ "hooks": ');
  });

  it("does the same when setup runs again", async () => {
    const { exitCode, stdout, stderr } = await run(
      ...["setup", "--source", "local", "--path", FRAMEWORK_PATH],
      ...["--ai", "claude", "--plugins", "aidd-test", "--yes"]
    );

    expect(exitCode).not.toBe(0);
    explicit(stdout + stderr);
    expect(await readFile(settings, "utf8")).toBe('{ "hooks": ');
  });

  it("names the file and what to do when clean meets it, and leaves it alone", async () => {
    const { exitCode, stdout, stderr } = await run("clean", "--force");

    expect(exitCode).not.toBe(0);
    explicit(stdout + stderr);
    expect(await readFile(settings, "utf8")).toBe('{ "hooks": ');
  });
});
