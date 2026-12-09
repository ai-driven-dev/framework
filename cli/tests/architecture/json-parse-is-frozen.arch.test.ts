/**
 * A user's file is parsed once, where a failure names the file: `tryParseJson`, or a catch that
 * throws `JsonParseError`. A bare `JSON.parse` lets a raw `SyntaxError` reach the person without
 * either. The files below predate the rule and are frozen: a count may only go down, and a file
 * not listed takes none. Limit: a parse of data aidd wrote itself is counted like the rest.
 */
import { describe, expect, it } from "vitest";
import { read, tsFilesUnder } from "./source-graph.js";

const FROZEN: Readonly<Record<string, number>> = {
  "src/contexts/auth/infrastructure/credential-record-file-adapter.ts": 1,
  "src/contexts/distribution/domain/catalog-parsers/copilot-marketplace-catalog.ts": 1,
  "src/contexts/distribution/infrastructure/marketplace-trust-store-adapter.ts": 1,
  "src/contexts/distribution/infrastructure/plugin-catalog-repository-adapter.ts": 1,
  "src/contexts/distribution/infrastructure/plugin-distribution-reader-adapter.ts": 1,
  "src/contexts/host-registration/infrastructure/marketplace/marketplace-list-parsers.ts": 2,
  "src/contexts/host-registration/infrastructure/marketplace/marketplace-registry-reader.ts": 1,
  "src/contexts/host-registration/infrastructure/plugin-list-parsers.ts": 4,
  "src/contexts/host-registration/infrastructure/plugin-registry/enabled-plugins-map-reader.ts": 1,
  "src/contexts/host-registration/infrastructure/plugin-registry/plugin-entries-by-scope-reader.ts": 1,
  "src/contexts/installation/application/detect-project-context.use-case.ts": 1,
  "src/contexts/installation/application/sync/tracked-shared-settings.ts": 2,
  "src/contexts/installation/domain/merged-files/merge-json.ts": 1,
  "src/contexts/installation/domain/merged-files/merge-removal.ts": 2,
  "src/contexts/installation/infrastructure/toml-edit.ts": 1,
  "src/contexts/recipes/domain/recipe-rules.ts": 1,
  "src/contexts/telemetry/infrastructure/sources/claude/claude-transcript-usage.ts": 1,
  "src/contexts/telemetry/infrastructure/sources/codex/codex-transcript-usage.ts": 1,
  "src/contexts/tools/domain/behaviours/codex/codex-flat-build.model.ts": 1,
  "src/contexts/tools/domain/behaviours/kiro/kiro-hooks.model.ts": 1,
  "src/contexts/tools/domain/bridges/bridge-hook-table.ts": 1,
  "src/contexts/tools/domain/bridges/bridge-source.ts": 1,
  "src/contexts/tools/domain/formats/json-writer.ts": 1,
  "src/contexts/tools/domain/formats/mcp/mcp-format.ts": 2,
  "src/contexts/tools/domain/formats/mcp/servers-keyed.ts": 1,
  "src/contexts/tools/domain/formats/mcp/typed-instructions.ts": 1,
  "src/contexts/tools/domain/formats/mcp/typed-mcp-merge.ts": 4,
  "src/contexts/tools/domain/formats/mcp/typed-mcp-section.ts": 1,
  "src/contexts/tools/domain/hooks/hooks-merge.ts": 2,
  "src/contexts/tools/domain/hooks/wrapped-command-hooks-convert.ts": 1,
  "src/contexts/tools/domain/hooks/wrapped-command-hooks-merge.ts": 1,
  "src/contexts/tools/domain/marketplace-catalog.ts": 1,
  "src/contexts/translate/application/sinks/disk-sink.ts": 2,
  "src/contexts/translate/domain/additive-mcp-merge.ts": 1,
  "src/contexts/translate/domain/canon-format.ts": 1,
  "src/contexts/translate/domain/layouts/install-native-hooks.ts": 1,
  "src/contexts/translate/infrastructure/schema-provider.ts": 1,
  "src/contexts/update/infrastructure/update-check-cache-adapter.ts": 1,
  "src/shared/domain/markdown.ts": 2,
  "src/shared/domain/plugin/source-parsing.ts": 1,
  "src/shared/domain/reading/hook-events.ts": 1,
  "src/shared/domain/reading/json-file.ts": 1,
  "src/shared/infrastructure/http-client.ts": 1,
};

const BARE_PARSE = /\bJSON\.parse\(/g;

function counts(): Record<string, number> {
  const found: Record<string, number> = {};
  for (const path of tsFilesUnder("src")) {
    const count = read(path).match(BARE_PARSE)?.length ?? 0;
    if (count > 0) found[path] = count;
  }
  return found;
}

describe("a bare JSON.parse", () => {
  it("is in no file the freeze does not list, and in no listed file more often than listed", () => {
    const grew = Object.entries(counts())
      .filter(([path, count]) => count > (FROZEN[path] ?? 0))
      .map(([path]) => path);

    expect(grew, "parse through tryParseJson and name the file in the error").toStrictEqual([]);
  });

  it("leaves no stale entry in the freeze", () => {
    const found = counts();
    const stale = Object.entries(FROZEN)
      .filter(([path, count]) => (found[path] ?? 0) !== count)
      .map(([path]) => path);

    expect(stale, "lower the count, or drop the file, in FROZEN").toStrictEqual([]);
  });
});
