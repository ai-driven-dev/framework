import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
