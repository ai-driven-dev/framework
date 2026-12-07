import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { parse as parseToml, stringify as stringifyToml } from "smol-toml";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { FileHash } from "../../src/shared/domain/file-hash.js";
import { stripJsonComments } from "../../src/shared/domain/reading/jsonc.js";
import { asPlainObject } from "../../src/shared/domain/reading/plain-object.js";
import { createTestEnv, FRAMEWORK_PATH, runCli } from "../shared/testing/cli-sandbox.builder.js";

type Settings = Record<string, unknown>;

interface Format {
  read(text: string): Settings;
  write(settings: Settings): string;
  /** A line the person wrote that no key holds; null where the format has none. */
  readonly comment: string | null;
}

const JSON_FORMAT: Format = {
  read: (text) => JSON.parse(stripJsonComments(text)),
  write: (settings) => JSON.stringify(settings, null, 2),
  comment: null,
};

const JSONC_FORMAT: Format = { ...JSON_FORMAT, comment: "// mine" };

const TOML_FORMAT: Format = {
  read: (text) => ({ ...parseToml(text) }),
  write: (settings) => stringifyToml(settings),
  comment: "# mine",
};

interface CoOwnedFile {
  readonly tool: string;
  readonly file: string;
  readonly format: Format;
  /** A shipped key the person changes: their value must win and outlive clean. */
  readonly changed: { readonly key: string; readonly value: unknown };
  /** The tools setup installs, when the file needs more than its own. */
  readonly tools?: string;
}

const CO_OWNED: readonly CoOwnedFile[] = [
  {
    tool: "cursor",
    file: ".cursor/settings.json",
    format: JSON_FORMAT,
    changed: { key: "cursor.chat.smoothStreaming", value: false },
  },
  {
    tool: "opencode",
    file: "opencode.json",
    format: JSON_FORMAT,
    changed: { key: "$schema", value: "https://example.com/mine.json" },
  },
  {
    tool: "kilo",
    file: ".kilo/kilo.jsonc",
    format: JSONC_FORMAT,
    changed: { key: "$schema", value: "https://example.com/mine.json" },
  },
  {
    tool: "codex",
    file: ".codex/config.toml",
    format: TOML_FORMAT,
    changed: { key: "approval_policy", value: "never" },
  },
  {
    tool: "copilot",
    file: ".vscode/settings.json",
    format: JSON_FORMAT,
    changed: { key: "chat.agent.maxRequests", value: 7 },
    tools: "copilot,vscode",
  },
];

/** A project set up with `row.tool`, the person's keys and comment added to its co-owned file. */
function editedProject(row: CoOwnedFile, name: string) {
  let test: Awaited<ReturnType<typeof createTestEnv>> | undefined;
  const env = () => {
    if (test === undefined) throw new Error("the project is set up in beforeAll");
    return test;
  };
  const theirs = { mine: "kept", [row.changed.key]: row.changed.value };
  const run = (...args: string[]) => runCli(args, env().projectDir, env().fakeHome);
  const text = () => readFile(join(env().projectDir, row.file), "utf8");
  const read = async () => row.format.read(await text());
  beforeAll(async () => {
    test = await createTestEnv(`${name}-${row.tool}`);
    const setup = await run(
      ...["setup", "--source", "local", "--path", FRAMEWORK_PATH],
      ...["--ide", row.tools ?? row.tool, "--plugins", "aidd-test", "--yes"]
    );
    expect(setup.exitCode, setup.stderr).toBe(0);
    const edited = row.format.write({ ...(await read()), ...theirs });
    const commented = row.format.comment === null ? edited : `${row.format.comment}\n${edited}`;
    await writeFile(join(env().projectDir, row.file), commented);
  });
  afterAll(() => env().cleanup());
  return {
    theirs,
    run,
    read,
    projectDir: () => env().projectDir,
    expectTheirsKept: async () => {
      expect(await read()).toMatchObject(theirs);
      if (row.format.comment !== null) expect(await text()).toContain(row.format.comment);
    },
  };
}

describe.each(CO_OWNED)("$file, which the person edits too, through the built binary", (row) => {
  const project = editedProject(row, "co-owned");

  it("keeps the person's keys through update, which needs no --force", async () => {
    const { exitCode, stderr } = await project.run("framework", "update");

    expect(exitCode, stderr).toBe(0);
    await project.expectTheirsKept();
  });

  it("keeps the person's keys through a sync, forced or not", async () => {
    for (const args of [["sync"], ["sync", "--force"]]) {
      const { exitCode, stderr } = await project.run(...args);

      expect(exitCode, stderr).toBe(0);
      await project.expectTheirsKept();
    }
  });

  it("leaves only the person's keys and comments after clean", async () => {
    const { exitCode, stderr } = await project.run("clean", "--force");

    expect(exitCode, stderr).toBe(0);
    await project.expectTheirsKept();
    expect(await project.read()).toStrictEqual(project.theirs);
  });
});

describe.each(CO_OWNED)("$file, a shipped value changed, before any update", (row) => {
  const project = editedProject(row, "co-owned-sync-first");

  it("keeps the person's value through a plain sync, which needs no --force", async () => {
    const { exitCode, stdout, stderr } = await project.run("sync");

    expect(exitCode, stdout + stderr).toBe(0);
    await project.expectTheirsKept();
  });
});

describe.each(CO_OWNED)("$file, recorded whole by an earlier release", (row) => {
  const project = editedProject(row, "co-owned-recorded-whole");
  beforeAll(() => recordAsWholeFile(project.projectDir(), row));

  it("keeps the person's keys through a forced sync, reading the record as co-owned", async () => {
    const { exitCode, stdout, stderr } = await project.run("sync", "--force");

    expect(exitCode, stderr).toBe(0);
    expect(stdout + stderr).not.toContain("Could not restore");
    await project.expectTheirsKept();
  });

  it("leaves only the person's keys after clean", async () => {
    const { exitCode, stderr } = await project.run("clean", "--force");

    expect(exitCode, stderr).toBe(0);
    expect(await project.read()).toStrictEqual(project.theirs);
  });
});

describe.each(CO_OWNED)("$file, recorded whole by an earlier release, on update", (row) => {
  const project = editedProject(row, "co-owned-update-recorded-whole");
  beforeAll(() => recordAsWholeFile(project.projectDir(), row));

  it("keeps the person's keys and records the file as merged", async () => {
    const { exitCode, stderr } = await project.run("framework", "update");

    expect(exitCode, stderr).toBe(0);
    await project.expectTheirsKept();
    const tool = (await manifestOf(project.projectDir())).tools[row.tool];
    expect(tool.files.map((f: { relativePath: string }) => f.relativePath)).not.toContain(row.file);
    expect(tool.mergeFiles.map((m: { relativePath: string }) => m.relativePath)).toContain(
      row.file
    );
  });
});

async function manifestOf(projectDir: string) {
  return JSON.parse(await readFile(join(projectDir, ".aidd", "manifest.json"), "utf8"));
}

/** The shape an earlier release wrote: the path tracked by one hash, no merged keys. */
async function recordAsWholeFile(projectDir: string, row: CoOwnedFile): Promise<void> {
  const manifest = await manifestOf(projectDir);
  const tool = manifest.tools[row.tool];
  tool.mergeFiles = tool.mergeFiles.filter(
    (m: { relativePath: string }) => m.relativePath !== row.file
  );
  tool.files.push({ relativePath: row.file, hash: "0".repeat(32) });
  await writeFile(join(projectDir, ".aidd", "manifest.json"), JSON.stringify(manifest, null, 2));
}

describe("claude's settings.local.json, which the host writes on registration and the person edits", () => {
  let test: Awaited<ReturnType<typeof createTestEnv>>;
  const local = () => join(test.projectDir, ".claude", "settings.local.json");
  const theirs = { permissions: { allow: ["Bash(npm test)"] } };

  beforeAll(async () => {
    test = await createTestEnv("co-owned-claude-local");
    const setup = await runCli(
      [
        ...["setup", "--source", "local", "--path", FRAMEWORK_PATH],
        ...["--ai", "claude", "--plugins", "aidd-test", "--yes"],
      ],
      test.projectDir,
      test.fakeHome
    );
    expect(setup.exitCode, setup.stderr).toBe(0);
    const registered = { "aidd-framework": { source: { source: "directory", path: "/built" } } };
    await writeFile(local(), JSON.stringify({ ...theirs, extraKnownMarketplaces: registered }));
  });
  afterAll(() => test.cleanup());

  it("keeps the person's keys after clean, taking out only aidd's registration", async () => {
    const { exitCode, stderr } = await runCli(["clean", "--force"], test.projectDir, test.fakeHome);

    expect(exitCode, stderr).toBe(0);
    expect(JSON.parse(await readFile(local(), "utf8"))).toStrictEqual(theirs);
  });
});

describe.each(CO_OWNED)("$file cut short, through the built binary", (row) => {
  let test: Awaited<ReturnType<typeof createTestEnv>>;
  const truncated = row.format === TOML_FORMAT ? 'approval_policy = "' : '{ "mine": ';
  const path = () => join(test.projectDir, row.file);
  const run = (...args: string[]) => runCli(args, test.projectDir, test.fakeHome);
  const setup = [
    ...["setup", "--source", "local", "--path", FRAMEWORK_PATH],
    ...["--ide", row.tools ?? row.tool, "--plugins", "aidd-test", "--yes"],
  ];
  const explicit = async (output: string) => {
    expect(output).toContain(`Cannot read ${path()}: not valid `);
    expect(output).toContain("Fix the file, or remove it, then run the command again.");
    expect(output).not.toMatch(/\n\s+at /);
    expect(await readFile(path(), "utf8")).toBe(truncated);
  };

  beforeAll(async () => {
    test = await createTestEnv(`co-owned-truncated-${row.tool}`);
    await mkdir(dirname(path()), { recursive: true });
    await writeFile(path(), truncated);
  });
  beforeEach(() => writeFile(path(), truncated));
  afterAll(() => test.cleanup());

  it("stops a setup that would merge into it, naming it and what to do", async () => {
    const { exitCode, stdout, stderr } = await run(...setup);

    expect(exitCode).not.toBe(0);
    await explicit(stdout + stderr);
  });

  it("is named by update, which reports the tool it could not update and goes on", async () => {
    await rm(path());
    expect((await run(...setup)).exitCode).toBe(0);
    await writeFile(path(), truncated);

    const { stdout, stderr } = await run("framework", "update");

    await explicit(stdout + stderr);
  });

  it.each([
    ["sync", ["sync", "--force"]],
    ["clean", ["clean", "--force"]],
  ])("stops %s, naming it and what to do", async (_, args) => {
    const { exitCode, stdout, stderr } = await run(...args);

    expect(exitCode).not.toBe(0);
    await explicit(stdout + stderr);
  });
});

describe("vscode's keybindings.json, an array the person adds bindings to", () => {
  let test: Awaited<ReturnType<typeof createTestEnv>>;
  const run = (...args: string[]) => runCli(args, test.projectDir, test.fakeHome);
  const path = () => join(test.projectDir, ".vscode", "keybindings.json");
  const mine = { key: "ctrl+alt+m", command: "my.command" };
  const read = async () => JSON.parse(stripJsonComments(await readFile(path(), "utf8")));
  const expectMineKept = async () => {
    expect(await read()).toContainEqual(mine);
    expect(await readFile(path(), "utf8")).toContain("// my bindings");
  };

  beforeAll(async () => {
    test = await createTestEnv("co-owned-keybindings");
    const setup = await run(
      ...["setup", "--source", "local", "--path", FRAMEWORK_PATH],
      ...["--ide", "vscode", "--plugins", "none", "--yes"]
    );
    expect(setup.exitCode, setup.stderr).toBe(0);
    const edited = [...(await read()), mine];
    await writeFile(path(), `// my bindings\n${JSON.stringify(edited, null, 2)}\n`);
  });
  afterAll(() => test.cleanup());

  it("keeps the person's binding through update, which needs no --force", async () => {
    const { exitCode, stderr } = await run("framework", "update");

    expect(exitCode, stderr).toBe(0);
    await expectMineKept();
  });

  it("keeps the person's binding through a sync, forced or not", async () => {
    for (const args of [["sync"], ["sync", "--force"]]) {
      const { exitCode, stderr } = await run(...args);

      expect(exitCode, stderr).toBe(0);
      await expectMineKept();
    }
  });

  it("leaves only the person's binding and comment after clean", async () => {
    const { exitCode, stderr } = await run("clean", "--force");

    expect(exitCode, stderr).toBe(0);
    await expectMineKept();
    expect(await read()).toStrictEqual([mine]);
  });
});

const TRANSLATED: readonly { tool: string; file: string; format: Format }[] = [
  { tool: "claude", file: ".claude/settings.json", format: JSONC_FORMAT },
  { tool: "claude", file: ".mcp.json", format: JSONC_FORMAT },
  { tool: "cursor", file: ".cursor/hooks.json", format: JSONC_FORMAT },
  { tool: "cursor", file: ".cursor/mcp.json", format: JSONC_FORMAT },
  { tool: "copilot", file: ".vscode/mcp.json", format: JSONC_FORMAT },
  { tool: "codex", file: ".codex/hooks.json", format: JSONC_FORMAT },
  { tool: "codex", file: ".codex/config.toml", format: TOML_FORMAT },
  { tool: "opencode", file: "opencode.json", format: JSONC_FORMAT },
  { tool: "kilo", file: ".kilo/kilo.jsonc", format: JSONC_FORMAT },
];

describe.each(TRANSLATED)("$file of a project a flat $tool build writes into", (row) => {
  let test: Awaited<ReturnType<typeof createTestEnv>>;
  const path = () => join(test.projectDir, row.file);
  const translate = (...extra: string[]) =>
    runCli(
      [
        ...["translate", FRAMEWORK_PATH, "--to", row.tool, "--as", "flat"],
        ...["--out", test.projectDir, ...extra],
      ],
      test.projectDir,
      test.fakeHome
    );

  beforeAll(async () => {
    test = await createTestEnv(`translate-co-owned-${row.tool}`);
  });
  afterAll(() => test.cleanup());

  it("keeps the person's keys and comment", async () => {
    await mkdir(dirname(path()), { recursive: true });
    await writeFile(path(), `${row.format.comment}\n${row.format.write({ mine: "kept" })}`);

    const { exitCode, stdout, stderr } = await translate();

    expect(exitCode, stdout + stderr).toBe(0);
    const text = await readFile(path(), "utf8");
    expect(row.format.read(text)).toMatchObject({ mine: "kept" });
    expect(text).toContain(row.format.comment);
  });

  it("stops on the file cut short, naming it and what to do, leaving it as it was", async () => {
    const truncated = row.format === TOML_FORMAT ? 'approval_policy = "' : '{ "mine": ';
    await writeFile(path(), truncated);

    const { exitCode, stdout, stderr } = await translate("--force");

    expect(exitCode).not.toBe(0);
    expect(stdout + stderr).toContain(`Cannot read ${path()}: not valid `);
    expect(stdout + stderr).toContain("Fix the file, or remove it, then run the command again.");
    expect(await readFile(path(), "utf8")).toBe(truncated);
  });
});

describe.each([
  ...CO_OWNED,
  { tool: "claude", file: ".claude/settings.json", format: JSON_FORMAT, tools: undefined },
])("$file left empty, through the built binary", (row) => {
  let test: Awaited<ReturnType<typeof createTestEnv>>;
  const path = () => join(test.projectDir, row.file);

  beforeAll(async () => {
    test = await createTestEnv(`co-owned-empty-${row.tool}`);
    await mkdir(dirname(path()), { recursive: true });
    await writeFile(path(), " \n");
  });
  afterAll(() => test.cleanup());

  it("is read as no file: setup writes what aidd ships into it", async () => {
    const { exitCode, stdout, stderr } = await runCli(
      [
        ...["setup", "--source", "local", "--path", FRAMEWORK_PATH],
        ...["--ide", row.tools ?? row.tool, "--plugins", "aidd-test", "--yes"],
      ],
      test.projectDir,
      test.fakeHome
    );

    expect(exitCode, stdout + stderr).toBe(0);
    expect(Object.keys(row.format.read(await readFile(path(), "utf8"))).length).toBeGreaterThan(0);
  });
});

describe("a codex config.toml whose [features] table a flat build adds a key to", () => {
  let test: Awaited<ReturnType<typeof createTestEnv>>;
  const path = () => join(test.projectDir, ".codex", "config.toml");
  const theirs = '# mine\nmodel = "o3"\n\n[features]\n# keep\nweb_search = true\n';

  beforeAll(async () => {
    test = await createTestEnv("translate-codex-table");
    await mkdir(dirname(path()), { recursive: true });
    await writeFile(path(), theirs);
  });
  afterAll(() => test.cleanup());

  it("keeps every comment, the added keys written inside the tables that hold them", async () => {
    const { exitCode, stdout, stderr } = await runCli(
      [
        ...["translate", FRAMEWORK_PATH, "--to", "codex", "--as", "flat"],
        ...["--out", test.projectDir],
      ],
      test.projectDir,
      test.fakeHome
    );

    expect(exitCode, stdout + stderr).toBe(0);
    const text = await readFile(path(), "utf8");
    expect(text).toContain("# mine");
    expect(text).toContain("# keep");
    expect(TOML_FORMAT.read(text)).toMatchObject({ model: "o3", features: { web_search: true } });
    expect(stdout + stderr).not.toContain("Rewrote");
  });
});

describe("a cursor setting an earlier release shipped with another value", () => {
  let test: Awaited<ReturnType<typeof createTestEnv>>;
  const settings = () => join(test.projectDir, ".cursor", "settings.json");
  const run = (...args: string[]) => runCli(args, test.projectDir, test.fakeHome);

  beforeAll(async () => {
    test = await createTestEnv("co-owned-earlier-shipped");
    const setup = await run(
      ...["setup", "--source", "local", "--path", FRAMEWORK_PATH],
      ...["--ide", "cursor", "--plugins", "none", "--yes"]
    );
    expect(setup.exitCode, setup.stderr).toBe(0);
    // As an earlier build left it: smoothStreaming shipped false, then changed by the person.
    const written = { "cursor.chat.smoothStreaming": false, "cursor.cpp.enabledFor": ["*"] };
    await writeFile(
      settings(),
      JSON.stringify({ ...written, "cursor.cpp.enabledFor": ["py"], mine: 1 }, null, 2)
    );
    await recordAsWritten(test.projectDir, "cursor", ".cursor/settings.json", written);
  });
  afterAll(() => test.cleanup());

  it("moves a value aidd wrote and nobody changed to what this build ships, keeping the person's", async () => {
    const { exitCode, stderr } = await run("framework", "update");

    expect(exitCode, stderr).toBe(0);
    expect(JSON.parse(await readFile(settings(), "utf8"))).toStrictEqual({
      "cursor.chat.smoothStreaming": true,
      "cursor.cpp.enabledFor": ["py", "*"],
      mine: 1,
    });
  });

  it("takes out on clean only what still holds aidd's value", async () => {
    const { exitCode, stderr } = await run("clean", "--force");

    expect(exitCode, stderr).toBe(0);
    expect(JSON.parse(await readFile(settings(), "utf8"))).toStrictEqual({
      "cursor.cpp.enabledFor": ["py"],
      mine: 1,
    });
  });
});

/** The record an earlier build kept: the hash of each value it wrote into the file. */
async function recordAsWritten(
  projectDir: string,
  tool: string,
  file: string,
  written: Record<string, unknown>
): Promise<void> {
  const manifest = await manifestOf(projectDir);
  const entry = manifest.tools[tool].mergeFiles.find(
    (m: { relativePath: string }) => m.relativePath === file
  );
  entry.entries = Object.fromEntries(
    Object.entries(written).map(([key, value]) => [key, FileHash.of(JSON.stringify(value)).value])
  );
  await writeFile(join(projectDir, ".aidd", "manifest.json"), JSON.stringify(manifest, null, 2));
}

describe.each([
  {
    tools: "claude",
    file: ".claude/settings.json",
    theirs: { respectGitignore: true, permissions: { allow: ["Bash(ls)"] }, model: "opus" },
    untouched: ["permissions", "deny"],
  },
  {
    tools: "copilot,vscode",
    file: ".vscode/settings.json",
    theirs: { "breadcrumbs.enabled": false, mine: "kept" },
    untouched: ["explorer.compactFolders"],
  },
  {
    tools: "opencode",
    file: "opencode.json",
    theirs: { $schema: "https://example.com/mine.json", mine: "kept" },
    untouched: ["instructions"],
  },
])("$file recorded the way a released CLI records it, every key as aidd's", (row) => {
  let test: Awaited<ReturnType<typeof createTestEnv>>;
  const path = () => join(test.projectDir, row.file);
  const run = (...args: string[]) => runCli(args, test.projectDir, test.fakeHome);
  const expectTheirsKept = async () =>
    expect(JSON.parse(stripJsonComments(await readFile(path(), "utf8")))).toMatchObject(row.theirs);

  beforeAll(async () => {
    test = await createTestEnv("co-owned-released-record");
    const setup = await run(
      ...["setup", "--source", "local", "--path", FRAMEWORK_PATH],
      ...["--ide", row.tools, "--plugins", "none", "--yes"]
    );
    expect(setup.exitCode, setup.stderr).toBe(0);
    const merged = { ...JSON.parse(await readFile(path(), "utf8")), ...row.theirs };
    await writeFile(path(), JSON.stringify(merged, null, 2));
    await recordAsReleased(test.projectDir, row.file, merged);
  });
  afterAll(() => test.cleanup());

  it.each([
    ["framework", "update"],
    ["sync", "--force"],
    ["clean", "--force"],
  ])("keeps the person's keys through %s %s", async (...command) => {
    const { exitCode, stderr } = await run(...command);

    expect(exitCode, stderr).toBe(0);
    await expectTheirsKept();
  });

  it("leaves no shipped key nobody touched after clean", async () => {
    const left: unknown = JSON.parse(stripJsonComments(await readFile(path(), "utf8")));

    expect(
      row.untouched.reduce<unknown>((at, key) => asPlainObject(at)?.[key], left)
    ).toBeUndefined();
  });
});

/** As a released CLI records a merged file: every key it holds, hashed, with no ownership marker. */
async function recordAsReleased(projectDir: string, file: string, held: Settings): Promise<void> {
  const manifest = await manifestOf(projectDir);
  for (const tool of Object.values<{ mergeFiles: Settings[] }>(manifest.tools)) {
    for (const entry of tool.mergeFiles) {
      if (entry.relativePath !== file) continue;
      delete entry.ownership;
      entry.entries = Object.fromEntries(
        Object.entries(held).map(([key, value]) => [key, FileHash.of(JSON.stringify(value)).value])
      );
    }
  }
  await writeFile(join(projectDir, ".aidd", "manifest.json"), JSON.stringify(manifest, null, 2));
}
