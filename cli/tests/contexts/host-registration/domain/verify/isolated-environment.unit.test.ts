import { describe, expect, it } from "vitest";
import { isolatedEnvironment } from "../../../../../src/contexts/host-registration/domain/verify/isolated-environment.js";

const PROFILE = "/tmp/aidd-host-profile-x";

/** What the machine holds: some of it harmless, some of it state a host would read. */
const AMBIENT = {
  PATH: "/usr/bin",
  LANG: "en_US.UTF-8",
  LC_ALL: "C",
  TZ: "UTC",
  HTTPS_PROXY: "http://proxy:3128",
  https_proxy: "http://proxy:3128",
  HTTP_PROXY: "http://proxy:3128",
  http_proxy: "http://proxy:3128",
  NO_PROXY: "localhost",
  no_proxy: "localhost",
  NODE_EXTRA_CA_CERTS: "/ca.pem",
  SSL_CERT_FILE: "/cert.pem",
  SSL_CERT_DIR: "/certs",
  SYSTEMROOT: "C:\\Windows",
  COMSPEC: "C:\\Windows\\cmd.exe",
  PATHEXT: ".EXE;.CMD",
  HOME: "/Users/someone",
  CLAUDE_CODE_PLUGIN_DIRS: "/dev/plugins",
  CLAUDE_CONFIG_DIR: "/Users/someone/.claude",
  GIT_DIR: "/repo/.git",
  GIT_CONFIG_COUNT: "1",
  FOO: "bar",
};

function build(options: Partial<Parameters<typeof isolatedEnvironment>[0]> = {}) {
  return isolatedEnvironment({
    ambient: AMBIENT,
    platform: "linux",
    profile: PROFILE,
    stateVariables: ["HOST_HOME", "HOST_CACHE_HOME"],
    ...options,
  });
}

describe("the environment a host runs in when it proves an install", () => {
  it("is exactly what the allow-list names, and the profile's own variables", () => {
    expect(Object.keys(build().variables).sort()).toStrictEqual(
      [
        "HOME",
        "HOST_CACHE_HOME",
        "HOST_HOME",
        "HTTPS_PROXY",
        "HTTP_PROXY",
        "LANG",
        "LC_ALL",
        "NODE_EXTRA_CA_CERTS",
        "NO_PROXY",
        "PATH",
        "SSL_CERT_DIR",
        "SSL_CERT_FILE",
        "TZ",
        "USERPROFILE",
        "XDG_CACHE_HOME",
        "XDG_CONFIG_HOME",
        "XDG_DATA_HOME",
        "APPDATA",
        "LOCALAPPDATA",
        "http_proxy",
        "https_proxy",
        "no_proxy",
      ].sort()
    );
  });

  it("carries the machine's value for what it allows, and none of what it does not", () => {
    const { variables } = build();

    expect(variables).toMatchObject({ PATH: "/usr/bin", TZ: "UTC", SSL_CERT_FILE: "/cert.pem" });
    for (const leaked of ["CLAUDE_CODE_PLUGIN_DIRS", "GIT_DIR", "GIT_CONFIG_COUNT", "FOO"])
      expect(variables).not.toHaveProperty(leaked);
  });

  it("keeps every place a host writes under the profile, the machine's own home included", () => {
    const { variables } = build();

    for (const name of [
      "HOME",
      "USERPROFILE",
      "XDG_CONFIG_HOME",
      "XDG_CACHE_HOME",
      "XDG_DATA_HOME",
      "APPDATA",
      "LOCALAPPDATA",
      "HOST_HOME",
      "HOST_CACHE_HOME",
    ])
      expect(variables[name]?.startsWith(PROFILE), name).toBe(true);
    expect(variables.HOST_HOME).not.toBe(variables.HOST_CACHE_HOME);
  });

  it("names a directory for each place it relocated below the profile, and not the profile", () => {
    const { variables, directories } = build();

    expect([...directories].sort()).toStrictEqual(
      [
        ...new Set(Object.values(variables).filter((value) => value.startsWith(`${PROFILE}/`))),
      ].sort()
    );
    expect(directories).toContain(variables.HOST_HOME);
    expect(directories).not.toContain(PROFILE);
  });

  it("leaves out an allowed variable the machine does not hold", () => {
    const { variables } = build({ ambient: { PATH: "/usr/bin" } });

    expect(variables).not.toHaveProperty("LANG");
    expect(variables).not.toHaveProperty("TZ");
  });

  it("adds the Windows system variables on Windows alone", () => {
    expect(build({ platform: "win32" }).variables).toMatchObject({
      SYSTEMROOT: "C:\\Windows",
      COMSPEC: "C:\\Windows\\cmd.exe",
      PATHEXT: ".EXE;.CMD",
    });
    for (const name of ["SYSTEMROOT", "COMSPEC", "PATHEXT"])
      expect(build().variables).not.toHaveProperty(name);
  });

  it("rewrites one remote to another, with one Git configuration pair, when asked", () => {
    const { variables } = build({
      redirect: { from: "https://example.test/c.git", to: "/srv/c.git" },
    });

    expect(
      Object.fromEntries(Object.entries(variables).filter(([name]) => name.startsWith("GIT_")))
    ).toStrictEqual({
      GIT_CONFIG_COUNT: "1",
      GIT_CONFIG_KEY_0: "url./srv/c.git.insteadOf",
      GIT_CONFIG_VALUE_0: "https://example.test/c.git",
    });
  });
});
