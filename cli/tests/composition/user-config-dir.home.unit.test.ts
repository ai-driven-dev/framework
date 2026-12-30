import { afterEach, describe, expect, it, vi } from "vitest";
import { homeDirOf, hostLocationOf } from "../../src/composition/user-config-dir.js";

// The operating system reports a home other than the one HOME names, as a Windows session does.
vi.mock("node:os", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:os")>()),
  homedir: () => "C:\\Users\\runneradmin",
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("resolving the home directory", () => {
  // Windows reads `USERPROFILE`, never `HOME`; no platform branch, so it fails anywhere.
  it("prefers HOME over the OS-reported home directory", () => {
    expect(
      homeDirOf((name) => ({ HOME: "C:\\sandbox\\home" })[name], "C:\\Users\\runneradmin")
    ).toBe("C:\\sandbox\\home");
  });

  it("falls back to the OS-reported home directory when HOME is unset", () => {
    expect(homeDirOf(() => undefined, "C:\\Users\\runneradmin")).toBe("C:\\Users\\runneradmin");
  });

  it("falls back when HOME is set but empty", () => {
    expect(homeDirOf(() => "", "C:\\Users\\runneradmin")).toBe("C:\\Users\\runneradmin");
  });

  it("reads the environment once, whatever HOME becomes after", () => {
    vi.stubEnv("HOME", "/sandbox/home");
    const { home } = hostLocationOf((name) => process.env[name]);
    vi.stubEnv("HOME", "/elsewhere");

    expect(home()).toBe("/sandbox/home");
  });
});
