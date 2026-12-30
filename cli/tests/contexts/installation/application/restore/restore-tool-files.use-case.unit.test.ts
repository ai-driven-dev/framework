import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { RestoreToolFilesRequest } from "../../../../../src/contexts/installation/application/restore/restore-tool-files.use-case.js";
import { Manifest } from "../../../../../src/contexts/installation/domain/manifest.js";
import type { Prompter } from "../../../../../src/orchestration/ports/prompter.js";
import { FileHash } from "../../../../../src/shared/domain/file-hash.js";
import { InstallationFile } from "../../../../../src/shared/domain/installation-file.js";
import { readMergeEntries } from "../../../../../src/shared/domain/merge.js";
import { CapturingLogger } from "../../../../shared/testing/capturing-logger.fake.js";
import { InMemoryFileAdapter } from "../../../../shared/testing/in-memory-file-adapter.fake.js";
import { mergingFiles } from "../../../../shared/testing/merging-files.builder.js";
import { TOOL } from "../../../../shared/testing/registered-tools.builder.js";
import { OverwritePrompter } from "../../../../shared/testing/scripted-prompter.fake.js";
import { restoreToolFilesOf } from "../../testing/build-restore.builder.js";

const PROJECT_ROOT = "/test-project";
const KEYBINDINGS = ".vscode/keybindings.json";
const EXTENSIONS = ".vscode/extensions.json";
const _GHOST = ".vscode/ghost.json";
const KEYBINDINGS_CONTENT = '[{"key":"ctrl+k","command":"noop"}]';
const EXTENSIONS_CONTENT = '{"recommendations":["a.ext"]}';

interface Installed {
  fs: InMemoryFileAdapter;
  manifest: Manifest;
}

function installedVscode(extraTracked: string[] = []): Installed {
  const fs = new InMemoryFileAdapter({
    [join(PROJECT_ROOT, KEYBINDINGS)]: KEYBINDINGS_CONTENT,
    [join(PROJECT_ROOT, EXTENSIONS)]: EXTENSIONS_CONTENT,
  });
  const manifest = Manifest.create();
  manifest.addTool(
    TOOL.vscode,
    "test",
    extraTracked.map(
      (relativePath) =>
        new InstallationFile({ relativePath, content: "", hash: FileHash.of(relativePath) })
    )
  );
  manifest.updateToolMergeFiles(TOOL.vscode, [
    { relativePath: KEYBINDINGS, sectionKey: null, entries: itemsOf(KEYBINDINGS_CONTENT) },
    {
      relativePath: EXTENSIONS,
      sectionKey: null,
      entries: { recommendations: FileHash.of(JSON.stringify(["a.ext"])) },
    },
  ]);
  return { fs, manifest };
}

function itemsOf(content: string) {
  const read = readMergeEntries(content, null);
  if (!read.ok) throw new Error(read.reason);
  return read.entries;
}

function restore(
  installed: Installed,
  overrides: Partial<RestoreToolFilesRequest> = {},
  prompter: Prompter = new OverwritePrompter(),
  logger = new CapturingLogger()
) {
  return restoreToolFilesOf({
    fs: mergingFiles(installed.fs),

    logger,
    prompter,
  }).execute({
    toolId: TOOL.vscode,
    manifest: installed.manifest,
    projectRoot: PROJECT_ROOT,
    version: "test",
    force: true,
    interactive: false,
    fileFilter: null,
    ...overrides,
  });
}

describe("RestoreToolFiles - what it reports", () => {
  it("announces the tool it is checking", async () => {
    const installed = installedVscode();
    const logger = new CapturingLogger();

    await restore(installed, {}, new OverwritePrompter(), logger);

    expect(logger.infoMessages).toStrictEqual(["Checking vscode for files to restore..."]);
  });

  it("reports nothing to restore when every tracked file and key is intact", async () => {
    const result = await restore(installedVscode());

    expect(result).toStrictEqual({
      toolId: TOOL.vscode,
      nothingToRestore: true,
      restored: [],
      kept: [],
      unrestorable: [],
    });
  });
});

describe("RestoreToolFiles - what it records", () => {
  it("keeps the version the tool was installed at, not the one the restore runs with", async () => {
    const installed = installedVscode();
    await installed.fs.writeFile(join(PROJECT_ROOT, KEYBINDINGS), "[]");

    await restore(installed, { version: "9.9.9" });

    expect(installed.manifest.getToolVersion(TOOL.vscode)).toBe("test");
  });

  it("keeps tracking the merge files when only a regular file was restored", async () => {
    const installed = installedVscode();
    const before = [...installed.manifest.getMergeFiles(TOOL.vscode)];
    await installed.fs.writeFile(join(PROJECT_ROOT, KEYBINDINGS), "[]");

    await restore(installed);

    expect(installed.manifest.getMergeFiles(TOOL.vscode)).toStrictEqual(before);
  });

  it("keeps tracking the regular files when only a merge file was restored", async () => {
    const installed = installedVscode();
    const before = [...installed.manifest.getToolFiles(TOOL.vscode)];
    await installed.fs.deleteFile(join(PROJECT_ROOT, EXTENSIONS));

    await restore(installed);

    expect(installed.manifest.getToolFiles(TOOL.vscode)).toStrictEqual(before);
  });
});
