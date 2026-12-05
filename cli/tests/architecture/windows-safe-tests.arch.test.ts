/**
 * The two ways a test went red on Windows only: a kit declared a platform the path module did
 * not follow, and a folder removal met a file Windows still held. Windows path rules come from
 * the `unit-windows` project's one setup file, a kit follows `process.platform`, and a folder is
 * removed through `removeTree`, which retries a held file.
 * Limit: a platform literal on the left of a comparison, or a removal spelled through a variable
 * holding `rm`, is not seen.
 */
import { describe, expect, it } from "vitest";
import { read, tsFilesUnder } from "./source-graph.js";

const EMULATION = "tests/setup/windows-emulation.ts";
const REMOVAL = "tests/shared/testing/remove-tree.builder.ts";
const SELF = "tests/architecture/windows-safe-tests.arch.test.ts";

const PATH_MOCK = /\bvi\.(?:mock|doMock)\(\s*["'](?:node:)?path["']/;
const PLATFORM_VALUE = /(?<!(?:[!=]==|\bcase)\s*)["'](?:win32|linux|darwin)["']/;
const REMOVAL_CALL = /\b(?:rm|rmSync)\(/g;

type Files = Readonly<Record<string, string>>;

function isKit(file: string): boolean {
  return file.includes("/testing/");
}

/** The index past the parenthesis closing the one opened just before `start`. */
function pastClosingParen(text: string, start: number): number {
  let depth = 1;
  let end = start;
  for (; depth > 0 && end < text.length; end++) {
    if (text[end] === "(") depth++;
    if (text[end] === ")") depth--;
  }
  return end;
}

/** The argument text of each `rm(`/`rmSync(` call, read to its closing parenthesis. */
function removalArguments(text: string): string[] {
  return [...text.matchAll(REMOVAL_CALL)].map((match) => {
    const start = match.index + match[0].length;
    return text.slice(start, pastClosingParen(text, start) - 1);
  });
}

function pathMocksOutsideEmulation(files: Files): string[] {
  return Object.entries(files)
    .filter(([file, text]) => file !== EMULATION && PATH_MOCK.test(text))
    .map(([file]) => file);
}

function kitsPinningAPlatform(files: Files): string[] {
  return Object.entries(files)
    .filter(([file, text]) => isKit(file) && PLATFORM_VALUE.test(text))
    .map(([file]) => file);
}

function treeRemovalsOutsideHelper(files: Files): string[] {
  return Object.entries(files)
    .filter(([file]) => file !== REMOVAL)
    .filter(([, text]) => removalArguments(text).some((args) => /recursive\s*:\s*true/.test(args)))
    .map(([file]) => file);
}

function testFiles(): Files {
  const files = tsFilesUnder("tests").filter(
    (file) => file !== SELF && !file.startsWith("tests/fixtures/")
  );
  return Object.fromEntries(files.map((file) => [file, read(file)]));
}

describe("Windows-safe tests", () => {
  it("refuses a path module mocked outside the Windows emulation", () => {
    const planted = {
      [EMULATION]: 'vi.mock("node:path", async () => ({}));',
      "tests/contexts/x/a.unit.test.ts": "vi.mock('node:path', async () => ({}));",
      "tests/contexts/x/b.unit.test.ts": 'vi.doMock(\n  "path", () => ({}));',
      "tests/contexts/x/c.unit.test.ts": 'vi.mock("node:fs/promises");',
    };

    expect(pathMocksOutsideEmulation(planted)).toEqual([
      "tests/contexts/x/a.unit.test.ts",
      "tests/contexts/x/b.unit.test.ts",
    ]);
  });

  it("refuses a kit that pins a platform, and lets it compare one or a test pass one", () => {
    const planted = {
      "tests/contexts/x/testing/run.builder.ts": 'const run = { platform: "linux" };',
      "tests/contexts/x/testing/host.fake.ts": "constructor(name = 'darwin') {}",
      "tests/contexts/x/testing/exe.builder.ts": 'process.platform === "win32" ? "a.exe" : "a";',
      "tests/contexts/x/testing/switch.builder.ts": 'switch (p) { case "linux": return 1; }',
      "tests/contexts/x/rules.unit.test.ts": 'rulesOf({ platform: "win32" });',
    };

    expect(kitsPinningAPlatform(planted)).toEqual([
      "tests/contexts/x/testing/run.builder.ts",
      "tests/contexts/x/testing/host.fake.ts",
    ]);
  });

  it("refuses a folder removed outside removeTree, on one line or several", () => {
    const planted = {
      [REMOVAL]: "rm(path, { recursive: true, force: true });",
      "tests/contexts/x/a.integration.test.ts": "await rm(join(dir, 'a'), { recursive: true });",
      "tests/contexts/x/b.integration.test.ts":
        "fs.rmSync(dir, {\n  force: true,\n  recursive: true,\n});",
      "tests/contexts/x/c.integration.test.ts": "await rm(join(dir, 'file.json'));",
      "tests/contexts/x/d.integration.test.ts": "await removeTree(dir);",
    };

    expect(treeRemovalsOutsideHelper(planted)).toEqual([
      "tests/contexts/x/a.integration.test.ts",
      "tests/contexts/x/b.integration.test.ts",
    ]);
  });

  it("mocks the path module only in the Windows emulation", () => {
    expect(pathMocksOutsideEmulation(testFiles())).toEqual([]);
  });

  it("pins no platform in a kit", () => {
    expect(kitsPinningAPlatform(testFiles())).toEqual([]);
  });

  it("removes every test folder through removeTree", () => {
    expect(treeRemovalsOutsideHelper(testFiles())).toEqual([]);
  });
});
