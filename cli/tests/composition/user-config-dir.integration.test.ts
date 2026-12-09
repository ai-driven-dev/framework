import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { userConfigDirOf } from "../../src/composition/user-config-dir.js";

const readerOf = (env: Record<string, string>) => (name: string) => env[name];

describe("locating the user config dir", () => {
  it("honors XDG_CONFIG_HOME when AIDD_USER_CONFIG_DIR is unset", () => {
    expect(userConfigDirOf(readerOf({ XDG_CONFIG_HOME: "/xdg/config" }), "/home")).toBe(
      join("/xdg/config", "aidd")
    );
  });

  it("prefers AIDD_USER_CONFIG_DIR over XDG_CONFIG_HOME", () => {
    const env = { AIDD_USER_CONFIG_DIR: "/custom/aidd", XDG_CONFIG_HOME: "/xdg/config" };
    expect(userConfigDirOf(readerOf(env), "/home")).toBe("/custom/aidd");
  });

  it("falls back to ~/.config/aidd when neither is set", () => {
    expect(userConfigDirOf(readerOf({}), "/home")).toBe(join("/home", ".config", "aidd"));
  });
});
