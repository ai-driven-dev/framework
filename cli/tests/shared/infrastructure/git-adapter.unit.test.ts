import { describe, expect, it } from "vitest";
import { gitEnvironment } from "../../../src/shared/infrastructure/git-adapter.js";

const AMBIENT = {
  PATH: "/usr/bin",
  HOME: "person-home",
  SSH_AUTH_SOCK: "/run/agent.sock",
  SSH_ASKPASS: "/usr/bin/askpass",
  HTTPS_PROXY: "http://proxy.invalid:3128",
  SSL_CERT_FILE: "/etc/ca.pem",
  MY_GIT_THING: "kept",
};

const REPOSITORY_POINTING = [
  "GIT_DIR",
  "GIT_WORK_TREE",
  "GIT_INDEX_FILE",
  "GIT_OBJECT_DIRECTORY",
  "GIT_COMMON_DIR",
  "GIT_CONFIG_COUNT",
  "GIT_CONFIG_KEY_0",
  "GIT_CONFIG_VALUE_0",
  "GIT_CONFIG_PARAMETERS",
  "GIT_CONFIG_GLOBAL",
  "GIT_AUTHOR_NAME",
];

const TRANSPORT = [
  "GIT_SSH",
  "GIT_SSH_COMMAND",
  "GIT_SSH_VARIANT",
  "GIT_PROXY_COMMAND",
  "GIT_HTTP_PROXY_AUTHMETHOD",
  "GIT_SSL_CAINFO",
  "GIT_SSL_CAPATH",
];

/** The configuration an environment hands git, key by key. */
function configuredBy(env: NodeJS.ProcessEnv): Record<string, string | undefined> {
  const count = Number(env.GIT_CONFIG_COUNT ?? 0);
  return Object.fromEntries(
    Array.from({ length: count }, (_, i) => [
      env[`GIT_CONFIG_KEY_${i}`],
      env[`GIT_CONFIG_VALUE_${i}`],
    ])
  );
}

const named = (names: readonly string[]) =>
  Object.fromEntries(names.map((n) => [n, `ambient-${n}`]));

describe("the environment git runs under", () => {
  it("drops every variable that points git at a repository, a configuration or an identity", () => {
    const env = gitEnvironment({ ...AMBIENT, ...named(REPOSITORY_POINTING) });

    for (const name of REPOSITORY_POINTING) {
      expect(String(env[name]), name).not.toMatch(/^ambient-/);
    }
  });

  it("keeps what a person sets to reach a remote", () => {
    const env = gitEnvironment({ ...AMBIENT, ...named(TRANSPORT) }, { userConfig: true });

    expect(env).toMatchObject({ ...AMBIENT, ...named(TRANSPORT) });
  });

  it("suppresses every prompt, whatever the process or the caller says", () => {
    const ambient = {
      ...AMBIENT,
      GIT_TERMINAL_PROMPT: "1",
      GIT_ASKPASS: "/usr/bin/dialog",
      GCM_INTERACTIVE: "always",
      SSH_ASKPASS_REQUIRE: "force",
    };
    const adding = { env: { GIT_TERMINAL_PROMPT: "1", GCM_INTERACTIVE: "always" } };

    for (const env of [gitEnvironment(ambient), gitEnvironment(ambient, adding)]) {
      expect(env).toMatchObject({
        GIT_TERMINAL_PROMPT: "0",
        GCM_INTERACTIVE: "never",
        SSH_ASKPASS_REQUIRE: "never",
      });
      expect(env.GIT_ASKPASS).toBeUndefined();
      expect(configuredBy(env)).toMatchObject({ "core.askPass": "" });
    }
  });

  it("matches a variable by its name whatever its case, as Windows does", () => {
    const env = gitEnvironment({ git_dir: "/elsewhere", Git_Ssh_Command: "ssh -i key" }, {});

    expect(env.git_dir).toBeUndefined();
    expect(env.Git_Ssh_Command).toBe("ssh -i key");
  });

  it("reads no configuration of the machine unless asked to", () => {
    expect(gitEnvironment(AMBIENT)).toMatchObject({
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_ATTR_NOSYSTEM: "1",
    });
    expect(configuredBy(gitEnvironment(AMBIENT))).toMatchObject({
      "core.attributesFile": "/dev/null",
    });
    const asked = gitEnvironment(
      { ...AMBIENT, GIT_CONFIG_GLOBAL: "/elsewhere" },
      { userConfig: true }
    );
    expect(asked.GIT_CONFIG_GLOBAL).toBeUndefined();
    expect(asked.GIT_CONFIG_NOSYSTEM).toBeUndefined();
    expect(asked.GIT_ATTR_NOSYSTEM).toBeUndefined();
    expect(configuredBy(asked)["core.attributesFile"]).toBeUndefined();
  });

  it("hands git the configuration of the caller as well as its own", () => {
    const env = gitEnvironment(AMBIENT, {
      env: {
        GIT_CONFIG_COUNT: "1",
        GIT_CONFIG_KEY_0: "url.local.insteadOf",
        GIT_CONFIG_VALUE_0: "remote",
      },
    });

    expect(configuredBy(env)).toMatchObject({
      "url.local.insteadOf": "remote",
      "core.askPass": "",
      "core.attributesFile": "/dev/null",
    });
  });

  it("takes what the caller adds, over everything else", () => {
    const env = gitEnvironment(AMBIENT, {
      env: { GIT_INDEX_FILE: "/scratch/index", GIT_DIR: "/chosen", PATH: "/stub" },
    });

    expect(env).toMatchObject({
      GIT_INDEX_FILE: "/scratch/index",
      GIT_DIR: "/chosen",
      PATH: "/stub",
    });
  });
});
