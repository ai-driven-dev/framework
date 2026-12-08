import { existsSync } from "node:fs";
import { chmod, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isolatedEnvironment } from "../../../../src/contexts/host-registration/domain/verify/isolated-environment.js";
import { HostCliAdapter } from "../../../../src/contexts/host-registration/infrastructure/host-cli-adapter.js";
import { IsolatedHostProfileAdapter } from "../../../../src/contexts/host-registration/infrastructure/isolated-host-profile-adapter.js";
import { UnregisteredToolError } from "../../../../src/shared/domain/shared.error.js";
import { makeTemporaryDirectory } from "../../../../src/shared/infrastructure/file-adapter.js";
import { TOOL } from "../../../shared/testing/registered-tools.builder.js";
import { STUB_HOST_BINARY } from "../testing/catalog-install-stub-host.builder.js";
import { type ScratchDirectory, scratchDirectory } from "../testing/scratch-directory.builder.js";

const SOURCE = { url: "https://example.test/catalog.git", ref: "v1.0.0" };
const STATE_VARIABLES = ["PROBE_STATE", "PROBE_CACHE"];

/** What the machine holds that a host must never see, beside what it may. */
const AMBIENT = {
  LANG: "en_US.UTF-8",
  CLAUDE_CODE_PLUGIN_DIRS: "/dev/plugins",
  CLAUDE_CONFIG_DIR: "/Users/someone/.claude",
  GIT_DIR: "/repo/.git",
  FOO: "bar",
};

/** A `#!/bin/sh` host that writes the environment and the arguments it ran with to a file, then
 * exits cleanly. It is the node binary running the script, so it needs no PATH of its own.
 * Windows runs no such script. */
async function writeRecordingHost(dir: string): Promise<string> {
  const out = join(dir, "seen.json");
  const dump = join(dir, "dump.cjs");
  await writeFile(
    dump,
    `require("node:fs").writeFileSync(${JSON.stringify(out)}, JSON.stringify({ env: process.env, argv: process.argv.slice(2) }));`
  );
  await writeFile(
    join(dir, STUB_HOST_BINARY),
    `#!/bin/sh\nexec '${process.execPath}' '${dump}' "$@"\n`
  );
  await chmod(join(dir, STUB_HOST_BINARY), 0o755);
  return out;
}

const hostsOf = (
  shape = {
    ref: { form: "url-fragment" as const },
    catalogFormat: "typed-source" as const,
    stateVariables: STATE_VARIABLES,
  }
) => new Map([[TOOL.claude, { binary: STUB_HOST_BINARY, shape: { unattendedGitCatalog: shape } }]]);

describe.skipIf(process.platform === "win32")("an isolated host profile", () => {
  let scratch: ScratchDirectory;
  let seenAt: string;
  const saved = { ...process.env };

  beforeEach(async () => {
    scratch = await scratchDirectory();
    seenAt = await writeRecordingHost(scratch.dir);
    for (const name of Object.keys(process.env)) delete process.env[name];
    Object.assign(process.env, AMBIENT, { PATH: scratch.dir, HOME: "/Users/someone" });
  });

  afterEach(async () => {
    for (const name of Object.keys(process.env)) delete process.env[name];
    Object.assign(process.env, saved);
    await scratch.dispose();
  });

  const profiles = () =>
    new IsolatedHostProfileAdapter(
      hostsOf(),
      (spec, env) => new HostCliAdapter(spec.binary, spec.shape, env),
      makeTemporaryDirectory
    );

  async function seenEnv(): Promise<Record<string, string>> {
    return JSON.parse(await readFile(seenAt, "utf-8")).env;
  }

  it("runs the host in the environment the allow-list builds for its profile, redirect included, and nothing of the machine's own", async () => {
    const redirect = { from: SOURCE.url, to: join(scratch.dir, "bare.git") };
    const profile = await profiles().open(TOOL.claude, { redirect });

    expect(profile.host.addGitMarketplace(SOURCE, "user")).toBeUndefined();
    const env = await seenEnv();
    const { variables } = isolatedEnvironment({
      ambient: process.env,
      platform: process.platform,
      profile: env.HOME ?? "",
      stateVariables: STATE_VARIABLES,
      redirect,
    });
    expect(env).toMatchObject(variables);
    expect(env.HOME).not.toBe("/Users/someone");
    for (const name of ["FOO", "CLAUDE_CODE_PLUGIN_DIRS", "GIT_DIR"])
      expect(env, name).not.toHaveProperty(name);
    expect(env.CLAUDE_CONFIG_DIR).toBeUndefined();
    await profile.dispose();
  });

  it("keeps what the host writes in directories made for it, all removed with the profile", async () => {
    const profile = await profiles().open(TOOL.claude, {});
    profile.host.addGitMarketplace(SOURCE, "user");
    const env = await seenEnv();

    expect(existsSync(env.PROBE_STATE ?? "")).toBe(true);
    await profile.dispose();

    expect(existsSync(env.HOME ?? "")).toBe(false);
  });

  it("leaves no profile behind when the host cannot be set up in it", async () => {
    let home = "";
    const failing = new IsolatedHostProfileAdapter(
      hostsOf(),
      (_spec, env) => {
        home = env.HOME ?? "";
        throw new Error("no host");
      },
      makeTemporaryDirectory
    );

    await expect(failing.open(TOOL.claude, {})).rejects.toThrow("no host");

    expect(home).not.toBe("");
    expect(existsSync(home)).toBe(false);
  });

  it("opens no profile for a tool that takes no Git catalog", async () => {
    await expect(profiles().open(TOOL.cursor, {})).rejects.toStrictEqual(
      new UnregisteredToolError(TOOL.cursor)
    );
  });
});
