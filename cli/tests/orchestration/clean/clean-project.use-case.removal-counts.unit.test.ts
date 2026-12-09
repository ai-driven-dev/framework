import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { UpdateGitignore } from "../../../src/contexts/installation/application/update-gitignore.use-case.js";
import { Manifest } from "../../../src/contexts/installation/domain/manifest.js";
import { RecordedPlugin } from "../../../src/contexts/installation/domain/plugins/recorded-plugin.js";
import { pluginScriptDir } from "../../../src/contexts/tools/domain/hooks/hooks-merge.js";
import { hashJsonEntries } from "../../../src/shared/domain/merge.js";
import { asPlainObject } from "../../../src/shared/domain/reading/plain-object.js";
import { CapturingLogger } from "../../shared/testing/capturing-logger.fake.js";
import { InMemoryFileAdapter } from "../../shared/testing/in-memory-file-adapter.fake.js";
import { InMemoryManifestRepository } from "../../shared/testing/in-memory-manifest-repository.fake.js";
import { mergingFiles } from "../../shared/testing/merging-files.builder.js";
import { present } from "../../shared/testing/present.builder.js";
import {
  atProject,
  knownHostSourceCleaner,
  md5,
  PROJECT_ROOT,
  seedTrackedFiles,
} from "../testing/clean-project.builder.js";
import {
  HOST,
  HOST_HOOKS_FILE,
  HOST_LOCAL_SETTINGS,
  hostCatalog,
  hostProjectHooks,
} from "../testing/synthetic-hosts.builder.js";

const AT_PROJECT = atProject(hostCatalog());
const CleanWithKnownHostSource = knownHostSourceCleaner(hostCatalog(), HOST);

describe("clean: removal counts", () => {
  describe("counting what was removed", () => {
    function buildCountingUseCase(
      fs: InMemoryFileAdapter,
      manifest: Manifest,
      logger = new CapturingLogger()
    ) {
      return new CleanWithKnownHostSource(
        mergingFiles(fs),
        new InMemoryManifestRepository(manifest, PROJECT_ROOT),
        logger,
        new UpdateGitignore(fs)
      );
    }

    it("counts every tracked file and names the tool being removed", async () => {
      const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
      const logger = new CapturingLogger();
      const useCase = buildCountingUseCase(
        fs,
        seedTrackedFiles(HOST, fs, ["a.md", "b.md"]),
        logger
      );

      const result = await useCase.execute({ ...AT_PROJECT, force: true });

      expect(result.fileCount).toBe(2);
      expect(fs.has(join(PROJECT_ROOT, "a.md"))).toBe(false);
      expect(fs.has(join(PROJECT_ROOT, "b.md"))).toBe(false);
      expect(logger.infoMessages).toStrictEqual([`Removing ${HOST.claude} files...`]);
    });

    it("counts the machine-local settings file a tool wrote outside the manifest", async () => {
      const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
      fs.setFile(join(PROJECT_ROOT, HOST_LOCAL_SETTINGS), "{}");
      const useCase = buildCountingUseCase(fs, seedTrackedFiles(HOST, fs, ["a.md"]));

      const result = await useCase.execute({ ...AT_PROJECT, force: true });

      expect(result.fileCount).toBe(2);
    });

    it("does not count a machine-local settings file that was never written", async () => {
      const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
      const useCase = buildCountingUseCase(fs, seedTrackedFiles(HOST, fs, ["a.md"]));

      const result = await useCase.execute({ ...AT_PROJECT, force: true });

      expect(result.fileCount).toBe(1);
    });

    it("counts the project hooks file a cursor plugin was unmerged from", async () => {
      const pluginName = "aidd-context";
      const scriptMarker = pluginScriptDir(present(hostProjectHooks).scriptsDir, pluginName);
      const command = `./${scriptMarker}run.js`;
      const manifest = Manifest.create();
      manifest.addTool(HOST.cursor, "1.0.0", []);
      manifest.addPlugin(
        HOST.cursor,
        RecordedPlugin.fromJSON({
          name: pluginName,
          source: { kind: "local", path: "/p" },
          version: "1.0.0",
          strict: false,
          files: {},
          scope: "project",
          projectHooks: {
            entries: [{ event: "PreToolUse", command, digest: md5(JSON.stringify({ command })) }],
            scripts: {},
          },
        })
      );
      const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
      fs.setFile(
        join(PROJECT_ROOT, HOST_HOOKS_FILE),
        JSON.stringify({
          version: 1,
          hooks: { PreToolUse: [{ command }] },
        })
      );
      const useCase = buildCountingUseCase(fs, manifest);

      const result = await useCase.execute({ ...AT_PROJECT, force: true });

      expect(result.fileCount).toBe(1);
    });

    describe("a file merged into one the project shares", () => {
      const MERGED = ".claude/settings.json";

      function seedMerged(
        fs: InMemoryFileAdapter,
        content: string | null,
        ownedKeys: string[]
      ): Manifest {
        const manifest = Manifest.create();
        const entries = recordedOf(content, ownedKeys);
        manifest.addTool(HOST.claude, "1.0.0", []);
        manifest.updateToolMergeFiles(HOST.claude, [
          { relativePath: MERGED, sectionKey: null, entries },
        ]);
        if (content !== null) fs.setFile(join(PROJECT_ROOT, MERGED), content);
        return manifest;
      }

      it("takes back only its own keys, leaving the project's, and counts the file once", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        const useCase = buildCountingUseCase(
          fs,
          seedMerged(fs, '{"owned":1,"theirs":2}', ["owned"])
        );

        const result = await useCase.execute({ ...AT_PROJECT, force: true });

        expect(fs.getFile(join(PROJECT_ROOT, MERGED))).toBe('{\n  "theirs": 2\n}');
        expect(result.fileCount).toBe(1);
      });

      it("deletes the file once nothing but its own keys was in it", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        const useCase = buildCountingUseCase(fs, seedMerged(fs, '{"owned":1}', ["owned"]));

        const result = await useCase.execute({ ...AT_PROJECT, force: true });

        expect(fs.has(join(PROJECT_ROOT, MERGED))).toBe(false);
        expect(result.fileCount).toBe(1);
      });

      it("keeps a merged file it recorded no key in, the person's content as it was", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        const useCase = buildCountingUseCase(fs, seedMerged(fs, '{"theirs":2}', []));

        await useCase.execute({ ...AT_PROJECT, force: true });

        expect(JSON.parse(fs.getFile(join(PROJECT_ROOT, MERGED)) ?? "null")).toStrictEqual({
          theirs: 2,
        });
      });

      it("skips a merged file already gone, without counting it", async () => {
        const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
        const useCase = buildCountingUseCase(fs, seedMerged(fs, null, ["owned"]));

        const result = await useCase.execute({ ...AT_PROJECT, force: true });

        expect(result.fileCount).toBe(0);
      });
    });
  });

  describe("what stays under .aidd/", () => {
    it("says it kept config.json, by its path", async () => {
      const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
      fs.setFile(join(PROJECT_ROOT, ".aidd", "config.json"), "{}");
      const logger = new CapturingLogger();
      const useCase = new CleanWithKnownHostSource(
        mergingFiles(fs),
        new InMemoryManifestRepository(seedTrackedFiles(HOST, fs, ["a.md"]), PROJECT_ROOT),
        logger,
        new UpdateGitignore(fs)
      );

      await useCase.execute({ ...AT_PROJECT, force: true });

      expect(logger.infoMessages).toStrictEqual([
        `Removing ${HOST.claude} files...`,
        "Kept .aidd/config.json",
      ]);
    });

    it("says nothing about config.json when another file is what keeps .aidd/ alive", async () => {
      const fs = new InMemoryFileAdapter({}, [PROJECT_ROOT]);
      fs.setFile(join(PROJECT_ROOT, ".aidd", "auth.json"), "{}");
      const logger = new CapturingLogger();
      const useCase = new CleanWithKnownHostSource(
        mergingFiles(fs),
        new InMemoryManifestRepository(seedTrackedFiles(HOST, fs, ["a.md"]), PROJECT_ROOT),
        logger,
        new UpdateGitignore(fs)
      );

      await useCase.execute({ ...AT_PROJECT, force: true });

      expect(logger.infoMessages).toStrictEqual([`Removing ${HOST.claude} files...`]);
    });
  });
});

/** What an install recorded for the keys it owns: the hash of each value it wrote. */
function recordedOf(content: string | null, ownedKeys: readonly string[]) {
  const written = asPlainObject(JSON.parse(content ?? "{}")) ?? {};
  return hashJsonEntries(Object.fromEntries(ownedKeys.map((key) => [key, written[key] ?? null])));
}
