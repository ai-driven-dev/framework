import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { trackedSharedSettings } from "../../../../../src/contexts/installation/application/sync/tracked-shared-settings.js";
import { FileHash } from "../../../../../src/shared/domain/file-hash.js";
import { InstallationFile } from "../../../../../src/shared/domain/installation-file.js";
import { InMemoryFileAdapter } from "../../../../shared/testing/in-memory-file-adapter.fake.js";
import { TOOL } from "../../../../shared/testing/registered-tools.builder.js";
import { aManifest } from "../../testing/manifest.builder.js";

const { claude } = TOOL;
const ROOT = "/project";
const PATH = ".claude/settings.json";
const ABSOLUTE = resolve(ROOT, PATH);

function trackedBy(onDisk?: string) {
  const content = "{}";
  const fs = new InMemoryFileAdapter(onDisk === undefined ? {} : { [ABSOLUTE]: onDisk });
  const manifest = aManifest()
    .withTool(claude, [
      new InstallationFile({ relativePath: PATH, content, hash: FileHash.of(content) }),
    ])
    .build();
  return { fs, manifest, settings: trackedSharedSettings({ fs }) };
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

  it("starts from nothing when the file holds no object", async () => {
    const { settings } = trackedBy('["x"]');

    await expect(settings.read(ROOT, PATH)).resolves.toEqual({});
  });
});

describe("TrackedSharedSettings write", () => {
  it("writes the file indented and records its hash in the manifest", async () => {
    const { settings, fs, manifest } = trackedBy();
    const content = JSON.stringify({ keep: 1 }, null, 2);

    await settings.write({ projectRoot: ROOT, path: PATH, manifest, toolId: claude }, { keep: 1 });

    await expect(fs.readFile(ABSOLUTE)).resolves.toBe(content);
    expect(manifest.getToolFiles(claude)[0]?.hash).toEqual(FileHash.of(content));
  });
});
