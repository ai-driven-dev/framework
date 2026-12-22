import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { WriteCatalogReadme } from "../../../../../src/contexts/distribution/application/publish/write-catalog-readme.use-case.js";
import type { WriteCatalogReadmeRequest } from "../../../../../src/contexts/distribution/contract/publish/write-catalog-readme.js";
import { InMemoryFileAdapter } from "../../../../shared/testing/in-memory-file-adapter.fake.js";
import {
  aBuiltCatalog,
  type BuiltCatalogOptions,
  CATALOG_FILE,
  PLUGIN_MANIFEST_FILE,
} from "../../testing/built-catalog.builder.js";

const DIR = resolve("/build/claude").replaceAll("\\", "/");

const REQUEST: WriteCatalogReadmeRequest = {
  tool: "claude",
  version: "v1.2.0",
  catalogDir: DIR,
  catalogFile: CATALOG_FILE,
  catalogFormat: "typed-source",
  pluginManifestFile: PLUGIN_MANIFEST_FILE,
  addCommand: (ref) => ["claude", "plugin", "marketplace", "add", `memory://m#${ref}`],
};

async function written(
  request: Partial<WriteCatalogReadmeRequest>,
  catalog: BuiltCatalogOptions = {}
) {
  const fs = new InMemoryFileAdapter();
  await aBuiltCatalog(fs, DIR, catalog);
  await new WriteCatalogReadme(fs, fs).execute({ ...REQUEST, ...request });
  return fs.readFile(join(DIR, "README.md"));
}

describe("when the readme of a built catalog is written", () => {
  it("adds it at its branch and pins it at its release tag", async () => {
    const text = await written({});

    expect(text).toContain("add 'memory://m#claude'\n");
    expect(text).toContain("add 'memory://m#claude-v1.2.0'\n");
  });

  it("serves a model variant on its own branch and tag, with the model of each agent", async () => {
    const text = await written({
      variant: "models",
      agentModels: [{ agents: ["reviewer"], model: "opus" }],
    });

    expect(text).toContain("add 'memory://m#claude-models'\n");
    expect(text).toContain("add 'memory://m#claude-models-v1.2.0'\n");
    expect(text).toContain("| reviewer | `opus` |");
  });

  it("lists the plugins the built catalog holds, with the description it gives them", async () => {
    const text = await written({}, { descriptions: { "aidd-dev": "Plan and build." } });

    expect(text).toContain("| `aidd-dev` | Plan and build. |\n| `aidd-vcs` |  |");
  });

  it("takes a plugin's description from its manifest where the catalog gives none", async () => {
    const text = await written(
      {},
      {
        descriptions: { "aidd-dev": "From the catalog." },
        manifestDescriptions: { "aidd-dev": "From the manifest.", "aidd-vcs": "Commit and push." },
      }
    );

    expect(text).toContain("| `aidd-dev` | From the catalog. |\n| `aidd-vcs` | Commit and push. |");
  });

  it("reads no manifest for a plugin the catalog takes from a repository", async () => {
    const text = await written({}, { fromRepository: ["aidd-vcs"] });

    expect(text).toContain("| `aidd-vcs` |  |");
  });
});
