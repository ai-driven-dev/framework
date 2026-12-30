import { describe, expect, it } from "vitest";
import {
  flatGlobalFilePath,
  nativeLayout,
} from "../../../../../src/contexts/tools/domain/sections/layout-section.js";
import { flatArtifactLayout } from "../../../../../src/shared/domain/materialization/flat-paths.js";

describe("a native layout", () => {
  it("refuses a user-scope install without the resolver of its user directory", () => {
    expect(() => nativeLayout({ pluginsDir: "", installScope: "user" })).toThrow(
      expect.objectContaining({
        detail: expect.stringContaining(
          "installScope 'user' requires a userPluginsDir home template."
        ),
      })
    );
  });
});

describe("the global files a flat tool maps to its user directory", () => {
  const plugin = { name: "p", agents: new Set(["a"]) };
  const map = flatGlobalFilePath(
    flatArtifactLayout(".x/", { skills: "nested", agent: { ext: ".md" } })
  );
  const mapped = (builtPath: string) => map(builtPath, plugin);

  it("keeps a plugin's skills and its own agents below the directory", () => {
    expect([mapped(".x/skills/p/SKILL.md"), mapped(".x/agents/p-a.md")]).toEqual([
      "skills/p/SKILL.md",
      "agents/p-a.md",
    ]);
  });

  it("keeps a plugin's prefixed skills when its layout is single-level, and no other plugin's", () => {
    const single = flatGlobalFilePath(
      flatArtifactLayout(".x/", { skills: "single-level", agent: { ext: ".md" } })
    );
    expect([
      single(".x/skills/p-review/SKILL.md", plugin),
      single(".x/skills/q-review/SKILL.md", plugin),
    ]).toEqual(["skills/p-review/SKILL.md", null]);
  });

  it("maps nothing outside the directory", () => {
    expect(mapped(".y/skills/p/SKILL.md")).toBeNull();
  });

  it("maps an agent only when it sits directly under agents and ends in .md", () => {
    expect([mapped(".x/nested/agents/p-a.md"), mapped(".x/agents/p-a.md.bak")]).toEqual([
      null,
      null,
    ]);
  });

  it("maps only agents prefixed with the plugin's name", () => {
    expect(mapped(".x/agents/q-a.md")).toBeNull();
  });
});

describe("a native layout's scope", () => {
  it("installs at project scope unless told otherwise", () => {
    expect(nativeLayout({ pluginsDir: ".x/" }).installScope).toBe("project");
  });
});
