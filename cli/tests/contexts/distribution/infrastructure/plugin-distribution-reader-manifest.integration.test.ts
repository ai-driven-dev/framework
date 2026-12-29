import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PluginDistributionReaderAdapter } from "../../../../src/contexts/distribution/infrastructure/plugin-distribution-reader-adapter.js";
import type { PluginDistribution } from "../../../../src/shared/domain/plugin/plugin-distribution.js";
import {
  InvalidPluginManifestError,
  InvalidPluginNameError,
  InvalidPluginVersionError,
  JsonParseError,
} from "../../../../src/shared/domain/shared.error.js";
import { InMemoryFileAdapter } from "../../../shared/testing/in-memory-file-adapter.fake.js";
import {
  SECOND_SYNTHETIC_TOOL,
  SYNTHETIC_TOOL,
} from "../../../shared/testing/synthetic-tool-id.builder.js";
import { manifestProbes } from "../testing/manifest-probes.builder.js";

const MANIFEST_PROBES = manifestProbes({
  claude: SYNTHETIC_TOOL,
  cursor: SECOND_SYNTHETIC_TOOL,
  codex: SECOND_SYNTHETIC_TOOL,
  copilot: SECOND_SYNTHETIC_TOOL,
});
const IN_MEMORY_ROOT = "/plugins/in-memory";
const IN_MEMORY_MANIFEST = ".claude-plugin/plugin.json";

function readInMemory(manifestText: string): Promise<PluginDistribution> {
  return new PluginDistributionReaderAdapter(
    new InMemoryFileAdapter({ [`${IN_MEMORY_ROOT}/${IN_MEMORY_MANIFEST}`]: manifestText }),
    MANIFEST_PROBES
  ).read(IN_MEMORY_ROOT);
}

function readManifest(manifest: Record<string, unknown>): Promise<PluginDistribution> {
  return readInMemory(JSON.stringify(manifest));
}

describe("PluginDistributionReaderAdapter manifest", () => {
  describe("the manifest's fields", () => {
    it("keeps name and version alone when nothing else is declared", async () => {
      const dist = await readManifest({ name: "full", version: "1.0.0" });

      expect(dist.manifest).toStrictEqual({ name: "full", version: "1.0.0" });
    });

    it("keeps a string description", async () => {
      const dist = await readManifest({ name: "full", version: "1.0.0", description: "A plugin" });

      expect(dist.manifest).toStrictEqual({
        name: "full",
        version: "1.0.0",
        description: "A plugin",
      });
    });

    it("drops a description that is not a string", async () => {
      const dist = await readManifest({ name: "full", version: "1.0.0", description: 42 });

      expect(dist.manifest).toStrictEqual({ name: "full", version: "1.0.0" });
    });

    it("keeps the author's name and email", async () => {
      const dist = await readManifest({
        name: "full",
        version: "1.0.0",
        author: { name: "Ann", email: "ann@example.com" },
      });

      expect(dist.manifest).toStrictEqual({
        name: "full",
        version: "1.0.0",
        author: { name: "Ann", email: "ann@example.com" },
      });
    });

    it("keeps the author's name alone when the email is not a string", async () => {
      const dist = await readManifest({
        name: "full",
        version: "1.0.0",
        author: { name: "Ann", email: 5 },
      });

      expect(dist.manifest).toStrictEqual({
        name: "full",
        version: "1.0.0",
        author: { name: "Ann" },
      });
    });

    it("drops an author whose name is not a string", async () => {
      const dist = await readManifest({
        name: "full",
        version: "1.0.0",
        author: { name: 5, email: "ann@example.com" },
      });

      expect(dist.manifest).toStrictEqual({ name: "full", version: "1.0.0" });
    });

    it("drops an author that is null", async () => {
      const dist = await readManifest({ name: "full", version: "1.0.0", author: null });

      expect(dist.manifest).toStrictEqual({ name: "full", version: "1.0.0" });
    });
  });

  describe("a plugin file it refuses", () => {
    it.each(["hooks/hooks.json", ".mcp.json"])(
      "names the plugin's own %s when it is not valid JSON, with its path",
      async (relativePath) => {
        const fs = new InMemoryFileAdapter({
          [`${IN_MEMORY_ROOT}/${IN_MEMORY_MANIFEST}`]: '{"name":"full","version":"1.0.0"}',
          [`${IN_MEMORY_ROOT}/${relativePath}`]: "{ not json",
        });

        const failure = await new PluginDistributionReaderAdapter(fs, MANIFEST_PROBES)
          .read(IN_MEMORY_ROOT)
          .catch((error) => error);

        expect(failure).toBeInstanceOf(JsonParseError);
        expect(failure).toMatchObject({ path: join(IN_MEMORY_ROOT, relativePath) });
      }
    );
  });

  describe("a manifest it refuses", () => {
    it("names invalid JSON, with the manifest path", async () => {
      const failure = await readInMemory("{ not json").catch((error) => error);

      expect(failure).toBeInstanceOf(JsonParseError);
      expect(failure).toMatchObject({ path: join(IN_MEMORY_ROOT, IN_MEMORY_MANIFEST) });
    });

    it.each([
      ["null", "null"],
      ["a list", "[]"],
      ["a string", '"full"'],
    ])("names a top level that is %s rather than an object", async (_shape, manifestText) => {
      await expect(readInMemory(manifestText)).rejects.toThrow(
        new InvalidPluginManifestError("plugin.json must be a JSON object")
      );
    });

    it("names a missing name", async () => {
      await expect(readManifest({ version: "1.0.0" })).rejects.toThrow(
        new InvalidPluginManifestError('"name" must be a non-empty string')
      );
    });

    it("names an empty name", async () => {
      await expect(readManifest({ name: "", version: "1.0.0" })).rejects.toThrow(
        new InvalidPluginManifestError('"name" must be a non-empty string')
      );
    });

    it("names a name outside lowercase alphanumerics and hyphens", async () => {
      await expect(readManifest({ name: "Bad Name", version: "1.0.0" })).rejects.toThrow(
        new InvalidPluginNameError("Bad Name")
      );
    });

    it("names a missing version", async () => {
      await expect(readManifest({ name: "full" })).rejects.toThrow(
        new InvalidPluginManifestError('"version" must be a non-empty string')
      );
    });

    it("names an empty version", async () => {
      await expect(readManifest({ name: "full", version: "" })).rejects.toThrow(
        new InvalidPluginManifestError('"version" must be a non-empty string')
      );
    });

    it("names a version that is not semver", async () => {
      await expect(readManifest({ name: "full", version: "latest" })).rejects.toThrow(
        new InvalidPluginVersionError("latest")
      );
    });
  });
});
