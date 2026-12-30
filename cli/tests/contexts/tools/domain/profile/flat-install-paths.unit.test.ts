import { describe, expect, it } from "vitest";
import { kilo } from "../../../../../src/composition/tool-profiles/kilo.js";
import { kiro } from "../../../../../src/composition/tool-profiles/kiro.js";
import { opencode } from "../../../../../src/composition/tool-profiles/opencode.js";

describe("where a flat plugin's files are installed", () => {
  // Both find a skill by its name: two plugins' `05-review` would collide if nested.
  it("names a skill with its plugin on OpenCode and Kilo, so two plugins' skills stay apart", () => {
    expect([
      opencode.flatInstallPath("skills", "aidd-dev", "05-review/SKILL.md"),
      kilo.flatInstallPath("skills", "aidd-dev", "05-review/SKILL.md"),
    ]).toStrictEqual([
      ".opencode/skills/aidd-dev-05-review/SKILL.md",
      ".kilo/skills/aidd-dev-05-review/SKILL.md",
    ]);
  });

  it("prefixes a skill with its plugin when the tool scans a single level", () => {
    expect(kiro.flatInstallPath("skills", "aidd", "plan/SKILL.md")).toBe(
      ".kiro/skills/aidd-plan/SKILL.md"
    );
  });

  it("places an agent as a build does, and nests rules and commands under their plugin", () => {
    expect([
      kiro.flatInstallPath("agents", "aidd", "a.md"),
      kiro.flatInstallPath("rules", "aidd", "r.md"),
      kiro.flatInstallPath("commands", "aidd", "c.md"),
    ]).toStrictEqual([
      ".kiro/agents/aidd-a.md",
      ".kiro/steering/aidd-r.md",
      ".kiro/prompts/aidd-c.md",
    ]);
  });

  it("owns what it places for a skill and an agent, and no other plugin's skill", () => {
    const placed = [
      opencode.flatInstallPath("skills", "aidd-dev", "plan/SKILL.md"),
      opencode.flatInstallPath("agents", "aidd-dev", "a.md"),
    ];
    expect(placed.map((path) => opencode.ownsFlatPath(path, "aidd-dev"))).toStrictEqual([
      true,
      true,
    ]);
    expect(
      opencode.ownsFlatPath(
        opencode.flatInstallPath("skills", "aidd-vcs", "plan/SKILL.md"),
        "aidd-dev"
      )
    ).toBe(false);
  });
});

describe("whether a built path belongs to a flat plugin", () => {
  it("owns a single-level skill by its plugin prefix and not a nested folder", () => {
    expect([
      kiro.ownsFlatPath(".kiro/skills/aidd-plan/SKILL.md", "aidd"),
      kiro.ownsFlatPath(".kiro/skills/aidd/plan/SKILL.md", "aidd"),
    ]).toStrictEqual([true, false]);
  });

  it("owns an agent by its plugin prefix", () => {
    expect([
      kiro.ownsFlatPath(".kiro/agents/aidd-a.md", "aidd"),
      kiro.ownsFlatPath(".kiro/agents/other-a.md", "aidd"),
    ]).toStrictEqual([true, false]);
  });

  it("owns nothing outside the tool's directory or above a section's file", () => {
    expect([
      kiro.ownsFlatPath(".agents/skills/aidd-plan/SKILL.md", "aidd"),
      kiro.ownsFlatPath(".kiro/skills", "aidd"),
    ]).toStrictEqual([false, false]);
  });
});
