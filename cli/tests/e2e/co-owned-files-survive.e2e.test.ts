import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parse as parseToml, stringify as stringifyToml } from "smol-toml";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { stripJsonComments } from "../../src/shared/domain/reading/jsonc.js";
import { asPlainObject } from "../../src/shared/domain/reading/plain-object.js";
import { createTestEnv, FRAMEWORK_PATH, runCli } from "../shared/testing/cli-sandbox.builder.js";
import { registeredTools, TOOL } from "../shared/testing/registered-tools.builder.js";

type Document = unknown;

/** How a file's format is read and written, and the comment a person can leave in it. */
interface Format {
  read(text: string): Document;
  write(document: Document): string;
  readonly comment: string | null;
}

const JSON_FORMAT: Format = {
  read: (text) => JSON.parse(stripJsonComments(text)),
  write: (document) => JSON.stringify(document, null, 2),
  comment: null,
};

const JSONC_FORMAT: Format = { ...JSON_FORMAT, comment: "// mine" };

const TOML_FORMAT: Format = {
  read: (text) => ({ ...parseToml(text) }),
  write: (document) => stringifyToml(asPlainObject(document) ?? {}),
  comment: "# mine",
};

/** What a person adds to a file of one shape: `edited` is the file they save, `alone` what clean leaves. */
interface Person {
  edit(shipped: Document): { readonly edited: Document; readonly alone: Document };
  expectKept(document: Document, alone: Document): void;
}

function scalarKeyOf(shipped: Document): [string, unknown] {
  const found = Object.entries(asPlainObject(shipped) ?? {}).find(
    ([, value]) =>
      typeof value === "boolean" || typeof value === "string" || typeof value === "number"
  );
  if (found === undefined) throw new Error("the shipped file holds no scalar key to change");
  return found;
}

const differentFrom = (value: unknown) =>
  typeof value === "boolean" ? !value : typeof value === "number" ? value + 1 : `${value}-mine`;

const keyedPerson: Person = {
  edit(shipped) {
    const [key, value] = scalarKeyOf(shipped);
    const alone = { mine: "kept", [key]: differentFrom(value) };
    return { edited: { ...asPlainObject(shipped), ...alone }, alone };
  },
  expectKept: (document, alone) => expect(document).toMatchObject(asPlainObject(alone) ?? {}),
};

const MINE = { key: "ctrl+alt+m", command: "my.command" };

const listPerson: Person = {
  edit: (shipped) => ({
    edited: [...(Array.isArray(shipped) ? shipped : []), MINE],
    alone: [MINE],
  }),
  expectKept: (document) => expect(document).toContainEqual(MINE),
};

const cursorSettings = registeredTools().aiProfile(TOOL.cursor).settingsFiles()[0].outputPath();
const kiloSettings = registeredTools().aiProfile(TOOL.kilo).settingsFiles()[0].outputPath();
const codexSettings = registeredTools().aiProfile(TOOL.codex).settingsFiles()[0].outputPath();
const keybindings = registeredTools().ideProfile(TOOL.vscode).configAsset("keybindings.json");

interface Family {
  readonly name: string;
  readonly file: string;
  readonly format: Format;
  readonly person: Person;
  readonly setup: readonly string[];
}

const FAMILIES: readonly Family[] = [
  {
    name: "JSON",
    file: cursorSettings,
    format: JSON_FORMAT,
    person: keyedPerson,
    setup: ["--ide", TOOL.cursor, "--plugins", "aidd-test"],
  },
  {
    name: "JSONC",
    file: kiloSettings,
    format: JSONC_FORMAT,
    person: keyedPerson,
    setup: ["--ide", TOOL.kilo, "--plugins", "aidd-test"],
  },
  {
    name: "TOML",
    file: codexSettings,
    format: TOML_FORMAT,
    person: keyedPerson,
    setup: ["--ide", TOOL.codex, "--plugins", "aidd-test"],
  },
  {
    name: "root array",
    file: keybindings?.destination ?? "",
    format: { ...JSON_FORMAT, comment: "// mine" },
    person: listPerson,
    setup: ["--ide", TOOL.vscode, "--plugins", "none"],
  },
];

describe.each(FAMILIES)("a co-owned $name file, which the person edits too", (family) => {
  let test: Awaited<ReturnType<typeof createTestEnv>>;
  const path = () => join(test.projectDir, family.file);
  const run = (...args: string[]) => runCli(args, test.projectDir, test.fakeHome);
  const text = () => readFile(path(), "utf8");
  const read = async () => family.format.read(await text());
  let alone: Document;
  const expectKept = async () => {
    family.person.expectKept(await read(), alone);
    if (family.format.comment !== null) expect(await text()).toContain(family.format.comment);
  };

  beforeAll(async () => {
    test = await createTestEnv(`co-owned-${family.name.replace(" ", "-")}`);
    const setup = await run(
      ...["setup", "--source", "local", "--path", FRAMEWORK_PATH],
      ...[...family.setup, "--yes"]
    );
    expect(setup.exitCode, setup.stderr).toBe(0);
    const person = family.person.edit(await read());
    alone = person.alone;
    const edited = family.format.write(person.edited);
    await writeFile(
      path(),
      family.format.comment === null ? edited : `${family.format.comment}\n${edited}`
    );
  });
  afterAll(() => test.cleanup());

  it("keeps the person's edits through update, which needs no --force", async () => {
    const { exitCode, stderr } = await run("framework", "update");

    expect(exitCode, stderr).toBe(0);
    await expectKept();
  });

  it("keeps the person's edits through a sync, forced or not", async () => {
    for (const args of [["sync"], ["sync", "--force"]]) {
      const { exitCode, stderr } = await run(...args);

      expect(exitCode, stderr).toBe(0);
      await expectKept();
    }
  });

  it("leaves only the person's edits and comments after clean", async () => {
    const { exitCode, stderr } = await run("clean", "--force");

    expect(exitCode, stderr).toBe(0);
    await expectKept();
    expect(await read()).toStrictEqual(alone);
  });
});
