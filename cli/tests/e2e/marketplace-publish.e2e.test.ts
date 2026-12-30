import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  aBareRemote,
  type GitRemote,
} from "../contexts/distribution/testing/git-remote.builder.js";
import { targetsWithHostedVariant } from "../shared/testing/catalog-of.builder.js";
import {
  createTestEnv,
  FRAMEWORK_PATH,
  pathWithoutAidd,
  runCli,
} from "../shared/testing/cli-sandbox.builder.js";
import { TOOL } from "../shared/testing/registered-tools.builder.js";
import { removeTree } from "../shared/testing/remove-tree.builder.js";

const REMOTE = "https://example.invalid/marketplaces.git";
const PLUGIN = "aidd-test";
const HOSTED = [TOOL.claude, TOOL.codex, TOOL.copilot] as const;
/** The hosts that also serve a model variant, on a channel of their own. */
const WITH_VARIANT = targetsWithHostedVariant(HOSTED);

/** What each host's own `plugin list --json` prints once the plugin is installed at `version`. */
const LISTINGS = {
  [TOOL.claude]: (version: string) =>
    JSON.stringify([{ id: `${PLUGIN}@aidd-framework`, scope: "user", enabled: true, version }]),
  [TOOL.codex]: (version: string) =>
    JSON.stringify({
      installed: [{ pluginId: `${PLUGIN}@aidd-framework`, enabled: true, version }],
    }),
  [TOOL.copilot]: (version: string) =>
    JSON.stringify([{ name: PLUGIN, marketplace: "aidd-framework", enabled: true, version }]),
};

/** A host binary that accepts every command and, asked for its plugin list, prints the file beside it. */
const STUB = `#!/bin/sh
here=$(dirname "$0")
case "$*" in
  *"plugin list"*) cat "$here/$(basename "$0").list" ;;
esac
`;

describe.skipIf(process.platform === "win32")(
  "marketplace publish through the built binary",
  () => {
    let test: Awaited<ReturnType<typeof createTestEnv>>;
    let hosts: string;
    let bare: GitRemote;

    beforeAll(async () => {
      test = await createTestEnv("marketplace-publish");
      hosts = await mkdtemp(join(tmpdir(), "aidd-hosts-"));
    });
    afterAll(async () => {
      await test.cleanup();
      await removeTree(hosts);
    });
    beforeEach(async () => {
      await bare?.dispose();
      bare = await aBareRemote();
      await removeTree(hosts);
      await mkdir(hosts);
      for (const tool of HOSTED) await installHost(tool, "0.1.0");
    });

    async function installHost(tool: (typeof HOSTED)[number], version: string): Promise<void> {
      await writeFile(join(hosts, tool), STUB);
      await chmod(join(hosts, tool), 0o755);
      await writeFile(join(hosts, `${tool}.list`), LISTINGS[tool](version));
    }

    const publish = (...args: string[]) =>
      runCli(["marketplace", "publish", ...args], test.projectDir, test.fakeHome, {
        env: { ...bare.env, PATH: [hosts, pathWithoutAidd()].join(delimiter) },
      });

    const release = ["--release", "v1.0.0", "--remote", REMOTE, "--source", FRAMEWORK_PATH];
    const redirected = () => [...release, "--redirect", bare.path];

    it("serves every hosted catalog on its version tag and its stable branch", async () => {
      const { exitCode, stdout } = await publish(...redirected());

      expect(exitCode).toBe(0);
      for (const tool of HOSTED) expect(stdout).toContain(`${tool}: v1.0.0 served`);
      for (const tool of WITH_VARIANT) expect(stdout).toContain(`${tool} (models): v1.0.0 served`);
      expect(bare.refNames().sort()).toEqual(
        [...HOSTED.map((tool) => `${tool}`), ...WITH_VARIANT.map((tool) => `${tool}-models`)]
          .flatMap((channel) => [`refs/heads/${channel}`, `refs/tags/${channel}-v1.0.0`])
          .sort()
      );
    });

    it("leaves a tool whose host lists another version tagged, not served, and publishes the others", async () => {
      await installHost(TOOL.codex, "9.9.9");

      const { exitCode, stderr, stdout } = await publish(...redirected());

      expect(exitCode).toBe(1);
      expect(stderr).toContain("codex: tagged, not verified");
      expect(stdout).toContain("claude: v1.0.0 served");
      expect(bare.refNames()).toContain("refs/tags/codex-v1.0.0");
      expect(bare.refNames()).not.toContain("refs/heads/codex");
      expect(bare.refNames()).toContain("refs/heads/copilot");
    });

    it("reports a tool whose host binary is missing, and publishes the others", async () => {
      await rm(join(hosts, TOOL.copilot));

      const { exitCode, stderr } = await publish(...redirected());

      expect(exitCode).toBe(1);
      expect(stderr).toContain("copilot: tagged, not verified");
      expect(bare.refNames()).toContain("refs/heads/claude");
      expect(bare.refNames()).not.toContain("refs/heads/copilot");
    });

    it("is refused by the option parser without a remote", async () => {
      const { exitCode, stderr } = await publish("--release", "v1.0.0");

      expect(exitCode).toBe(1);
      expect(stderr).toContain("--remote");
    });

    it("refuses a release that is not a version before building anything", async () => {
      const { exitCode, stderr } = await publish(
        "--release",
        "1.0.0",
        "--remote",
        REMOTE,
        "--source",
        FRAMEWORK_PATH,
        "--redirect",
        bare.path
      );

      expect(exitCode).toBe(1);
      expect(stderr).toContain("1.0.0");
      expect(bare.refNames()).toEqual([]);
    });
  }
);
