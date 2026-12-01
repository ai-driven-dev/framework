import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { describe, expect, it, vi } from "vitest";
import { HostCliAdapter } from "../../../../src/contexts/host-registration/infrastructure/host-cli-adapter.js";

vi.mock("node:child_process", () => ({
  spawnSync: vi.fn(),
}));

const mockSpawnSync = vi.mocked(spawnSync);

function makeResult(overrides: Partial<ReturnType<typeof spawnSync>>) {
  return {
    pid: 1,
    output: [],
    stdout: "",
    stderr: "",
    status: 0,
    signal: null,
    error: undefined,
    ...overrides,
  } as ReturnType<typeof spawnSync>;
}

// Claude is the one profile that declares `scopeArgs`; codex and copilot declare none and get
// nothing appended whatever is passed, which is why neither carries a test like this one.
function claudeAdapter(): HostCliAdapter {
  return new HostCliAdapter("claude", {
    scopeArgs: { project: ["--scope", "local"], user: ["--scope", "user"] },
    enableVerb: "install",
    disableVerb: "uninstall",
  });
}

describe("ClaudeCliAdapter - plugin enable/uninstall carry the requested scope", () => {
  it("enables a plugin at project scope by default - --scope local, never claude's own implicit default", () => {
    mockSpawnSync.mockReturnValue(makeResult({}));

    claudeAdapter().enablePlugin("aidd-context@aidd-framework");

    expect(mockSpawnSync).toHaveBeenCalledWith(
      "claude",
      ["plugin", "install", "aidd-context@aidd-framework", "--scope", "local"],
      expect.anything()
    );
  });

  it("enables a plugin at user scope when asked", () => {
    mockSpawnSync.mockReturnValue(makeResult({}));

    claudeAdapter().enablePlugin("aidd-context@aidd-framework", "user");

    expect(mockSpawnSync).toHaveBeenCalledWith(
      "claude",
      ["plugin", "install", "aidd-context@aidd-framework", "--scope", "user"],
      expect.anything()
    );
  });

  it("uninstalls a plugin at project scope by default", () => {
    mockSpawnSync.mockReturnValue(makeResult({}));

    claudeAdapter().uninstallPlugin("aidd-context@aidd-framework");

    expect(mockSpawnSync).toHaveBeenCalledWith(
      "claude",
      ["plugin", "uninstall", "aidd-context@aidd-framework", "--scope", "local"],
      expect.anything()
    );
  });

  it("uninstalls a plugin at user scope when asked", () => {
    mockSpawnSync.mockReturnValue(makeResult({}));

    claudeAdapter().uninstallPlugin("aidd-context@aidd-framework", "user");

    expect(mockSpawnSync).toHaveBeenCalledWith(
      "claude",
      ["plugin", "uninstall", "aidd-context@aidd-framework", "--scope", "user"],
      expect.anything()
    );
  });
});

describe("ClaudeCliAdapter - removing a user-scope marketplace deletes its registration", () => {
  const adapter = () =>
    new HostCliAdapter("claude", {
      scopeArgs: { project: ["--scope", "local"], user: ["--scope", "user"] },
      userRemoveArgs: [],
      pluginListLayout: "id-scope-rows",
    });

  function listing(stdout: string, status = 0) {
    mockSpawnSync.mockReset();
    mockSpawnSync.mockImplementation((_binary, args) =>
      (args as string[])[1] === "list" ? makeResult({ stdout, status }) : makeResult({})
    );
  }

  const removeArgs = () => mockSpawnSync.mock.calls.at(-1)?.[1];

  it("names no scope when no project uses it, from the home directory, so the registration goes too", () => {
    listing('[{"id":"aidd-dev@aidd-framework","scope":"user"},{"id":"x@other","scope":"local"}]');

    adapter().removeMarketplace("aidd-framework", "user");

    expect(mockSpawnSync).toHaveBeenLastCalledWith(
      "claude",
      ["plugin", "marketplace", "remove", "aidd-framework"],
      expect.objectContaining({ cwd: homedir() })
    );
  });

  it("stays at user scope when a project installed from it, so that project keeps its plugins", () => {
    listing('[{"id":"aidd-dev@aidd-framework","scope":"local","projectPath":"/p"}]');

    adapter().removeMarketplace("aidd-framework", "user");

    expect(removeArgs()).toEqual([
      "plugin",
      "marketplace",
      "remove",
      "aidd-framework",
      "--scope",
      "user",
    ]);
  });

  it.each([
    ["fails", "", 1],
    ["answers no JSON", "not json", 0],
  ])("stays at user scope when the list %s, never the wider removal", (_case, stdout, status) => {
    listing(stdout, status);

    adapter().removeMarketplace("aidd-framework", "user");

    expect(removeArgs()).toEqual([
      "plugin",
      "marketplace",
      "remove",
      "aidd-framework",
      "--scope",
      "user",
    ]);
  });

  it("keeps the project scope's own arguments, from the current directory", () => {
    mockSpawnSync.mockReturnValue(makeResult({}));

    adapter().removeMarketplace("aidd-framework", "project");

    expect(mockSpawnSync).toHaveBeenCalledWith(
      "claude",
      ["plugin", "marketplace", "remove", "aidd-framework", "--scope", "local"],
      expect.not.objectContaining({ cwd: expect.anything() })
    );
  });
});

describe("ClaudeCliAdapter - bringing an installed plugin to its catalogue's version", () => {
  const adapter = () =>
    new HostCliAdapter("claude", {
      scopeArgs: { project: ["--scope", "local"], user: ["--scope", "user"] },
      updateVerb: "update",
      pluginListLayout: "id-scope-rows",
    });

  const row = (id: string, scope: string, version: string, folderVersion: string) => ({
    id,
    scope,
    version,
    folderVersion,
    enabled: true,
  });

  function listing(rows: unknown) {
    mockSpawnSync.mockReset();
    mockSpawnSync.mockReturnValue(makeResult({ stdout: JSON.stringify(rows) }));
  }

  it("updates the exact ref at the scope it is installed at", () => {
    mockSpawnSync.mockReturnValue(makeResult({}));

    adapter().updatePlugin("aidd-context@aidd-framework", "user");

    expect(mockSpawnSync).toHaveBeenCalledWith(
      "claude",
      ["plugin", "update", "aidd-context@aidd-framework", "--scope", "user"],
      expect.anything()
    );
  });

  it("updates at project scope, claude's local one, when no scope is asked", () => {
    mockSpawnSync.mockReturnValue(makeResult({}));

    adapter().updatePlugin("p@mk");

    expect(mockSpawnSync).toHaveBeenCalledWith(
      "claude",
      ["plugin", "update", "p@mk", "--scope", "local"],
      expect.anything()
    );
  });

  it("words a refused update with the command it ran", () => {
    mockSpawnSync.mockReturnValue(makeResult({ status: 1, stderr: "boom" }));

    expect(adapter().updatePlugin("p@mk", "user")).toEqual({
      detail: "claude plugin update p@mk failed: boom",
    });
  });

  it("names the refs installed at that scope whose copy differs from the catalogue's version", () => {
    listing([
      row("aidd-context@aidd-framework", "user", "2.11.0", "2.13.0"),
      row("aidd-dev@aidd-framework", "user", "2.10.0", "2.10.0"),
      row("aidd-vcs@aidd-framework", "local", "1.0.0", "1.1.0"),
    ]);

    expect(adapter().refsDifferingFromCatalog("user")).toEqual(["aidd-context@aidd-framework"]);
    expect(adapter().refsDifferingFromCatalog("project")).toEqual(["aidd-vcs@aidd-framework"]);
  });

  it("names nothing for a plugin the host lists as disabled", () => {
    listing([{ ...row("p@mk", "user", "1.0.0", "1.1.0"), enabled: false }]);

    expect(adapter().refsDifferingFromCatalog("user")).toEqual([]);
  });

  it("names nothing for a plugin the host lists without a catalogue version", () => {
    listing([{ id: "p@mk", scope: "user", version: "1.0.0", enabled: true }]);

    expect(adapter().refsDifferingFromCatalog("user")).toEqual([]);
  });

  it("answers nothing when the list cannot be read", () => {
    mockSpawnSync.mockReset();
    mockSpawnSync.mockReturnValue(makeResult({ status: 1 }));

    expect(adapter().refsDifferingFromCatalog("user")).toBeUndefined();
  });
});
