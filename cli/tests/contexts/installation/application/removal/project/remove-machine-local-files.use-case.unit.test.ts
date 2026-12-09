import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RemoveMachineLocalFiles } from "../../../../../../src/contexts/installation/application/removal/project/remove-machine-local-files.use-case.js";
import { RecordedPlugin } from "../../../../../../src/contexts/installation/domain/plugins/recorded-plugin.js";
import { FileHash } from "../../../../../../src/shared/domain/file-hash.js";
import { InMemoryFileAdapter } from "../../../../../shared/testing/in-memory-file-adapter.fake.js";
import { mergingFiles } from "../../../../../shared/testing/merging-files.builder.js";
import { projectIntegrationOver } from "../../../../../shared/testing/project-integration.builder.js";
import { registeredTools, TOOL } from "../../../../../shared/testing/registered-tools.builder.js";
import { saying } from "../../../../../shared/testing/saying.builder.js";
import { cursorHookScriptDir } from "../../../testing/cursor-hook-scripts.builder.js";
import { aManifest } from "../../../testing/manifest.builder.js";

const ROOT = "/test-project";

function localPlugin(name: string, marketplace?: string): RecordedPlugin {
  return RecordedPlugin.fromMetadata({
    name,
    version: "1.0.0",
    source: { kind: "local", path: "/p" },
    strict: false,
    scope: "project",
    marketplace,
  });
}

describe("removing the machine-local files of a project", () => {
  describe("the machine-local settings file the host writes when aidd registers", () => {
    const tools = registeredTools();
    const [settings = ""] = tools.profile(TOOL.claude).machineLocalFiles();
    const path = join(ROOT, settings);
    const ours = { "aidd-framework": { source: { source: "directory", path: "/built" } } };
    const manifest = aManifest()
      .withTool(TOOL.claude, [])
      .withPlugin(TOOL.claude, localPlugin("aidd-test", "aidd-framework"))
      .build();
    const remove = (fs: InMemoryFileAdapter) =>
      new RemoveMachineLocalFiles(
        mergingFiles(fs),
        tools,
        projectIntegrationOver(fs).removeIntegration
      ).execute(manifest, ROOT, { overwriteEdited: false });

    it("is deleted and counted when aidd's registration is all it holds", async () => {
      const fs = new InMemoryFileAdapter({
        [path]: JSON.stringify({ extraKnownMarketplaces: ours }),
      });

      expect(await remove(fs)).toBe(1);
      expect(fs.has(path)).toBe(false);
    });

    it("keeps everything else the person or the host keeps in it", async () => {
      const theirs = {
        permissions: { allow: ["Bash(npm test)"] },
        extraKnownMarketplaces: { theirs: { source: { source: "github", repo: "o/r" } } },
      };
      const fs = new InMemoryFileAdapter({
        [path]: JSON.stringify({
          ...theirs,
          extraKnownMarketplaces: { ...ours, ...theirs.extraKnownMarketplaces },
        }),
      });

      await remove(fs);

      expect(JSON.parse(await fs.readFile(path))).toStrictEqual(theirs);
    });

    it("is refused by name, left byte-identical, when it is not valid JSON", async () => {
      const fs = new InMemoryFileAdapter({ [path]: '{ "permissions": ' });

      await expect(remove(fs)).rejects.toThrow(saying(`Cannot read ${path}: not valid JSON (`));
      expect(await fs.readFile(path)).toBe('{ "permissions": ');
    });
  });

  describe("over a hook script edited after install", () => {
    const script = `${cursorHookScriptDir("aidd-context")}run.js`;
    const manifest = aManifest()
      .withTool(TOOL.cursor, [])
      .withPlugin(
        TOOL.cursor,
        localPlugin("aidd-context").withProjectHooks({
          entries: [],
          scripts: new Map([[script, FileHash.of("// installed").value]]),
        })
      )
      .build();

    function editedScript(): InMemoryFileAdapter {
      const fs = new InMemoryFileAdapter();
      fs.setFile(join(ROOT, script), "// edited");
      return fs;
    }

    it("removes it when forced", async () => {
      const fs = editedScript();

      await new RemoveMachineLocalFiles(
        mergingFiles(fs),
        registeredTools(),
        projectIntegrationOver(fs).removeIntegration
      ).execute(manifest, ROOT, {
        overwriteEdited: true,
      });

      expect(fs.has(join(ROOT, script))).toBe(false);
    });

    it("refuses to remove it unless forced", async () => {
      const fs = editedScript();

      await expect(
        new RemoveMachineLocalFiles(
          mergingFiles(fs),
          registeredTools(),
          projectIntegrationOver(fs).removeIntegration
        ).execute(manifest, ROOT, {
          overwriteEdited: false,
        })
      ).rejects.toThrow(saying("edited after install"));
    });
  });

  it("asks no AI profile of a tool that is not an AI tool", async () => {
    const manifest = aManifest()
      .withTool(TOOL.vscode, [])
      .withPlugin(TOOL.vscode, localPlugin("ide-plugin"))
      .build();

    const fs = new InMemoryFileAdapter();
    await expect(
      new RemoveMachineLocalFiles(
        mergingFiles(fs),
        registeredTools(),
        projectIntegrationOver(fs).removeIntegration
      ).execute(manifest, ROOT, { overwriteEdited: false })
    ).resolves.toBe(0);
  });
});
