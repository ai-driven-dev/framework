import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { trackedSharedSettings } from "../../../../../src/contexts/installation/application/sync/tracked-shared-settings.js";
import { InMemoryFileAdapter } from "../../../../shared/testing/in-memory-file-adapter.fake.js";
import { mergingFiles } from "../../../../shared/testing/merging-files.builder.js";

const ROOT = "/project";
const PATH = ".claude/settings.json";
const ABSOLUTE = resolve(ROOT, PATH);

function trackedBy(onDisk?: string) {
  const fs = new InMemoryFileAdapter(onDisk === undefined ? {} : { [ABSOLUTE]: onDisk });
  return { fs, settings: trackedSharedSettings({ fs: mergingFiles(fs) }) };
}

describe("TrackedSharedSettings read", () => {
  it("starts from nothing when the file does not exist", async () => {
    const { settings } = trackedBy();

    await expect(settings.read(ROOT, PATH)).resolves.toEqual({});
  });

  it("returns the parsed object", async () => {
    const { settings } = trackedBy('{"keep":1}');

    await expect(settings.read(ROOT, PATH)).resolves.toEqual({ keep: 1 });
  });

  it("refuses a file that is not valid JSON, naming it", async () => {
    const { settings } = trackedBy('{"enabledPlugins": ');

    await expect(settings.read(ROOT, PATH)).rejects.toMatchObject({
      code: "json-parse",
      path: ABSOLUTE,
    });
  });

  it("reads a hand-edited file with a trailing comma or a comment", async () => {
    const { settings } = trackedBy('{ // mine\n "keep": 1, }');

    await expect(settings.read(ROOT, PATH)).resolves.toEqual({ keep: 1 });
  });

  it("starts from nothing when read for a removal", async () => {
    const { settings } = trackedBy('{"enabledPlugins": ');

    await expect(settings.readQuietly(ROOT, PATH)).resolves.toEqual({});
  });

  it("starts from nothing when the file is empty", async () => {
    const { settings } = trackedBy("  \n");

    await expect(settings.read(ROOT, PATH)).resolves.toEqual({});
  });

  it("starts from nothing when the file holds no object", async () => {
    const { settings } = trackedBy('["x"]');

    await expect(settings.read(ROOT, PATH)).resolves.toEqual({});
  });
});

describe("TrackedSharedSettings write", () => {
  it("writes the file indented", async () => {
    const { settings, fs } = trackedBy();

    await settings.write(ROOT, PATH, { keep: 1 });

    await expect(fs.readFile(ABSOLUTE)).resolves.toBe(JSON.stringify({ keep: 1 }, null, 2));
  });

  it("keeps the person's byte order mark and comments", async () => {
    const { settings, fs } = trackedBy('\uFEFF{\n  // mine\n  "keep": 1\n}');

    await settings.write(ROOT, PATH, { keep: 1, added: 2 });

    await expect(fs.readFile(ABSOLUTE)).resolves.toBe(
      '\uFEFF{\n  // mine\n  "keep": 1,\n  "added": 2\n}'
    );
  });

  it("writes nothing when the file already holds the content", async () => {
    const { settings, fs } = trackedBy('{"keep":1}');

    await settings.write(ROOT, PATH, { keep: 1 });

    await expect(fs.readFile(ABSOLUTE)).resolves.toBe('{"keep":1}');
  });
});
