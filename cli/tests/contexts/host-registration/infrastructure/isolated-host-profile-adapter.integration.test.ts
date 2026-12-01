import { existsSync } from "node:fs";
import { chmod, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HostCliAdapter } from "../../../../src/contexts/host-registration/infrastructure/host-cli-adapter.js";
import { IsolatedHostProfileAdapter } from "../../../../src/contexts/host-registration/infrastructure/isolated-host-profile-adapter.js";
import { UnregisteredToolError } from "../../../../src/shared/domain/shared.error.js";
import { TOOL } from "../../../shared/testing/registered-tools.builder.js";
import { STUB_HOST_BINARY } from "../testing/catalog-install-stub-host.builder.js";
import { type ScratchDirectory, scratchDirectory } from "../testing/scratch-directory.builder.js";

const SOURCE = { url: "https://example.test/catalog.git", ref: "v1.0.0" };

/** What the machine holds that a host must never see, beside what it may. */
const AMBIENT = {
  LANG: "en_US.UTF-8",
  TZ: "UTC",
  CLAUDE_CODE_PLUGIN_DIRS: "/dev/plugins",
  CLAUDE_CONFIG_DIR: "/Users/someone/.claude",
  GIT_DIR: "/repo/.git",
  GIT_CONFIG_COUNT: "9",
  FOO: "bar",
};

/** The variables the shell that runs the stub, and the system it runs on, add on their own. */
const SHELL_OWN = ["PWD", "OLDPWD", "SHLVL", "_", "__CF_USER_TEXT_ENCODING"];

interface Seen {
  readonly env: Record<string, string>;
  readonly argv: string[];
}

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
      new Map([
        [
          TOOL.claude,
          {
            binary: STUB_HOST_BINARY,
            shape: {
              unattendedGitCatalog: {
                ref: { form: "url-fragment" as const },
                stateVariables: ["PROBE_STATE", "PROBE_CACHE"],
              },
            },
          },
        ],
      ]),
      (spec, context) => new HostCliAdapter(spec.binary, spec.shape, context)
    );

  async function seen(): Promise<Seen> {
    return JSON.parse(await readFile(seenAt, "utf-8"));
  }

  it("runs the host with the allow-listed environment and nothing else of the machine's", async () => {
    const profile = await profiles().open(TOOL.claude);

    expect(profile.host.addGitMarketplace(SOURCE, "user")).toBeUndefined();
    const { env, argv } = await seen();
    for (const name of SHELL_OWN) delete env[name];
    expect(Object.keys(env).sort()).toStrictEqual(
      [
        "APPDATA",
        "HOME",
        "LANG",
        "LOCALAPPDATA",
        "PATH",
        "PROBE_CACHE",
        "PROBE_STATE",
        "TZ",
        "USERPROFILE",
        "XDG_CACHE_HOME",
        "XDG_CONFIG_HOME",
        "XDG_DATA_HOME",
      ].sort()
    );
    expect(argv).toStrictEqual([
      "plugin",
      "marketplace",
      "add",
      "https://example.test/catalog.git#v1.0.0",
    ]);
    await profile.dispose();
  });

  it("keeps everything the host writes in a directory of its own, removed with the profile", async () => {
    const profile = await profiles().open(TOOL.claude);
    profile.host.addGitMarketplace(SOURCE, "user");
    const { env } = await seen();

    expect(existsSync(env.PROBE_STATE ?? "")).toBe(true);
    expect(env.HOME).not.toBe("/Users/someone");
    await profile.dispose();

    expect(existsSync(env.HOME ?? "")).toBe(false);
  });

  it("makes Git read one remote as another, with one configuration pair, when asked", async () => {
    const redirect = { from: SOURCE.url, to: join(scratch.dir, "bare.git") };
    const profile = await profiles().open(TOOL.claude, { redirect });

    profile.host.addGitMarketplace(SOURCE, "user");
    const { env } = await seen();

    expect(
      Object.fromEntries(Object.entries(env).filter(([name]) => name.startsWith("GIT_")))
    ).toStrictEqual({
      GIT_CONFIG_COUNT: "1",
      GIT_CONFIG_KEY_0: `url.${redirect.to}.insteadOf`,
      GIT_CONFIG_VALUE_0: redirect.from,
    });
    await profile.dispose();
  });

  it("leaves no profile behind when the host cannot be set up in it", async () => {
    let home = "";
    const failing = new IsolatedHostProfileAdapter(
      new Map([
        [
          TOOL.claude,
          {
            binary: STUB_HOST_BINARY,
            shape: {
              unattendedGitCatalog: { ref: { form: "url-fragment" as const }, stateVariables: [] },
            },
          },
        ],
      ]),
      (_spec, context) => {
        home = context.home;
        throw new Error("no host");
      }
    );

    await expect(failing.open(TOOL.claude)).rejects.toThrow("no host");

    expect(home).not.toBe("");
    expect(existsSync(home)).toBe(false);
  });

  it("opens no profile for a tool that declares no unattended Git catalog", async () => {
    await expect(profiles().open(TOOL.cursor)).rejects.toStrictEqual(
      new UnregisteredToolError(TOOL.cursor)
    );
  });
});
