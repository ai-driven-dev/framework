import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_GH_TIMEOUTS,
  GhCliAdapter,
  type GhTimeouts,
} from "../../../../src/contexts/auth/infrastructure/gh-cli-adapter.js";
import { AuthenticationError } from "../../../../src/shared/domain/shared.error.js";
import {
  aMachineWith,
  type StubBehaviour,
  type StubBinary,
} from "../testing/stub-binary.builder.js";

/** Starting the stub is a node process: on a loaded machine that alone can outlast the real limits. */
const PATIENT: GhTimeouts = { tokenMs: 120_000, loginMs: 120_000 };

const IMPATIENT: GhTimeouts = { tokenMs: 200, loginMs: 200 };

describe("GhCliAdapter on a machine with a gh script", () => {
  let machine: StubBinary;

  afterEach(async () => {
    await machine.dispose();
  });

  async function givenGh(behaviour: StubBehaviour | null): Promise<GhCliAdapter> {
    machine = await aMachineWith("gh", behaviour);
    return new GhCliAdapter(PATIENT);
  }

  async function givenHangingGh(): Promise<GhCliAdapter> {
    machine = await aMachineWith("gh", { hangs: true });
    return new GhCliAdapter(IMPATIENT);
  }

  describe("the commands it runs", () => {
    it("reads the token through `gh auth token`", async () => {
      const gh = await givenGh({ stdout: "ghp_abc\n" });

      gh.read();

      expect(await machine.invocations()).toStrictEqual([["auth", "token"]]);
    });

    it("reads the login through `gh api user`", async () => {
      const gh = await givenGh({ stdout: "octocat\n" });

      await gh.verify();

      expect(await machine.invocations()).toStrictEqual([["api", "user", "--jq", ".login"]]);
    });

    it("gives up on a gh that never answers a token read, at the limit it is given", async () => {
      const gh = await givenHangingGh();
      const started = Date.now();

      expect(gh.read()).toBeNull();

      expect(Date.now() - started).toBeGreaterThanOrEqual(IMPATIENT.tokenMs - 100);
    });

    it("gives up on a gh that never answers a login read, at the limit it is given", async () => {
      const gh = await givenHangingGh();
      const started = Date.now();

      await expect(gh.verify()).rejects.toThrow(new AuthenticationError("gh CLI"));

      expect(Date.now() - started).toBeGreaterThanOrEqual(IMPATIENT.loginMs - 100);
    });

    it("runs production with 3 s for a token and 5 s for a login", () => {
      expect(DEFAULT_GH_TIMEOUTS).toStrictEqual({ tokenMs: 3000, loginMs: 5000 });
    });
  });

  describe("resolving a token", () => {
    it("answers the token gh prints, trimmed", async () => {
      expect((await givenGh({ stdout: "ghp_abc123\n" })).read()).toBe("ghp_abc123");
    });

    it("answers null when gh is absent", async () => {
      expect((await givenGh(null)).read()).toBeNull();
    });

    it("answers null when gh prints nothing", async () => {
      expect((await givenGh({ stdout: "   " })).read()).toBeNull();
    });
  });

  describe("when gh fails", () => {
    it.each([
      ["names the exit code when gh wrote nothing", { status: 1 }, "exited with code 1"],
      [
        "names the upgrade when gh lacks `auth token`",
        { status: 1, stderr: 'unknown command "token" for "gh auth"' },
        "gh CLI is too old to support",
      ],
      [
        "names its stderr, trimmed",
        { status: 1, stderr: "  boom  \n" },
        "gh auth token failed: boom",
      ],
    ])("%s", async (_case, behaviour, detail) => {
      const gh = await givenGh(behaviour);

      expect(() => gh.read()).toThrow(
        expect.objectContaining({ detail: expect.stringContaining(detail) })
      );
    });
  });

  it.skipIf(process.platform === "win32")(
    "says the code is unknown when gh left none",
    async () => {
      const gh = await givenGh({ killed: true });

      expect(() => gh.read()).toThrow(
        expect.objectContaining({ detail: expect.stringContaining("exited with code unknown") })
      );
    }
  );

  describe("when the gh CLI is asked who is logged in", () => {
    it("answers the login gh prints, trimmed", async () => {
      expect(await (await givenGh({ stdout: "  octocat\n" })).verify()).toBe("octocat");
    });

    it.each([
      ["is absent", null],
      ["exits non-zero", { status: 1, stderr: "not logged in", stdout: "octocat\n" }],
      ["prints an empty login", { stdout: "  \n" }],
    ])("refuses when gh %s", async (_situation, behaviour) => {
      const gh = await givenGh(behaviour);

      await expect(gh.verify()).rejects.toThrow(new AuthenticationError("gh CLI"));
    });
  });
});
