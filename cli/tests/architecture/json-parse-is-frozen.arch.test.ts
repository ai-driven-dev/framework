/**
 * A user's file is parsed once, where a failure names the file: `tryParseJson`, or a catch that
 * throws `JsonParseError`. A bare `JSON.parse` lets a raw `SyntaxError` reach the person without
 * either. The files below predate the rule and are frozen: a count may only go down, and a file
 * not listed takes none. The remaining entries never parse a file a person or plugin author edits:
 * they parse aidd's own output, text validated upstream, host tool stdout, or a server response.
 */
import { describe, expect, it } from "vitest";
import { read, tsFilesUnder } from "./source-graph.js";

const FROZEN: Readonly<Record<string, number>> = {
  "src/contexts/host-registration/infrastructure/marketplace/marketplace-list-parsers.ts": 2,
  "src/contexts/host-registration/infrastructure/plugin-list-parsers.ts": 3,
  "src/contexts/installation/application/sync/tracked-shared-settings.ts": 2,
  "src/contexts/installation/domain/merged-files/merge-json.ts": 1,
  "src/contexts/installation/domain/merged-files/merge-removal.ts": 2,
  "src/contexts/installation/infrastructure/toml-edit.ts": 1,
  "src/contexts/tools/domain/behaviours/codex/codex-flat-build.model.ts": 1,
  "src/contexts/tools/domain/behaviours/kiro/kiro-hooks.model.ts": 1,
  "src/contexts/tools/domain/bridges/bridge-hook-table.ts": 1,
  "src/contexts/tools/domain/bridges/bridge-source.ts": 1,
  "src/contexts/tools/domain/formats/json-writer.ts": 1,
  "src/contexts/tools/domain/formats/mcp/mcp-format.ts": 4,
  "src/contexts/tools/domain/formats/mcp/servers-keyed.ts": 1,
  "src/contexts/tools/domain/formats/mcp/typed-instructions.ts": 1,
  "src/contexts/tools/domain/formats/mcp/typed-mcp-merge.ts": 4,
  "src/contexts/tools/domain/formats/mcp/typed-mcp-section.ts": 1,
  "src/contexts/tools/domain/hooks/hooks-merge.ts": 2,
  "src/contexts/tools/domain/hooks/wrapped-command-hooks-convert.ts": 1,
  "src/contexts/tools/domain/hooks/wrapped-command-hooks-merge.ts": 1,
  "src/contexts/tools/domain/marketplace-catalog.ts": 1,
  "src/contexts/translate/domain/additive-mcp-merge.ts": 1,
  "src/contexts/translate/domain/canon-format.ts": 1,
  "src/contexts/translate/domain/layouts/install-native-hooks.ts": 1,
  "src/contexts/translate/infrastructure/schema-provider.ts": 1,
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
