import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  caseInsensitiveFileSystem,
  claudeStateDirOf,
  declaringSessionOf,
} from "../../src/composition/contexts/telemetry.js";

describe("which file systems answer one directory to several spellings", () => {
  it.each([
    ["darwin", true],
    ["win32", true],
    ["linux", false],
    ["freebsd", false],
  ] as const)("%s: %s", (platform, expected) => {
    expect(caseInsensitiveFileSystem(platform)).toBe(expected);
  });
});

describe("the session a declaration binds", () => {
  it.each([
    ["Claude Code's", "b", "b"],
    ["none, outside a session", undefined, null],
    ["none, when Claude Code's is empty", "", null],
  ] as const)("is %s", (_name, session, expected) => {
    expect(
      declaringSessionOf((name) => (name === "CLAUDE_CODE_SESSION_ID" ? session : undefined))
    ).toBe(expected);
  });
});

describe("where Claude Code keeps its configuration", () => {
  const at = (env: Record<string, string>) =>
    claudeStateDirOf({ home: () => "/home/p", env: (name) => env[name] });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is the directory the handed environment names, never the ambient one", () => {
    vi.stubEnv("CLAUDE_CONFIG_DIR", "/ambient");
    expect(at({ CLAUDE_CONFIG_DIR: "/cfg/claude" })).toBe(join("/cfg/claude"));
  });

  it("is .claude under the home when the variable is unset or empty", () => {
    expect(at({})).toBe(join("/home/p", ".claude"));
    expect(at({ CLAUDE_CONFIG_DIR: "" })).toBe(join("/home/p", ".claude"));
  });
});
