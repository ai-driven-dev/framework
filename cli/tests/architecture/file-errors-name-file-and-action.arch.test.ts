/** An error about a file the person owns says which file, why, and what to do about it. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { CredentialRecordUnreadableError } from "../../src/contexts/auth/contract/auth.error.js";
import {
  MalformedMarketplaceCatalogError,
  UnreadableMarketplaceRegistryError,
} from "../../src/contexts/distribution/contract/distribution.error.js";
import { UnreadableBuiltCatalogError } from "../../src/contexts/host-registration/contract/host-registration.error.js";
import {
  ManifestMigrationError,
  ManifestUnavailableError,
  ManifestUnreadableError,
} from "../../src/contexts/installation/contract/installation.error.js";
import { UpdatePathEscapesPluginError } from "../../src/contexts/machine-claims/contract/machine-claims.error.js";
import { render } from "../../src/presentation/errors/error-translator.presenter.js";
import {
  JsonParseError,
  UnreadableUserSourceReferencesError,
} from "../../src/shared/domain/shared.error.js";
import { CLI_ROOT } from "./source-graph.js";

const FILE = "<home>/.config/tool/settings.json";

/** One error per class that carries a path, built the way production builds it. */
const SAMPLES: Readonly<Record<string, () => Error>> = {
  CredentialRecordUnreadableError: () => new CredentialRecordUnreadableError(FILE, "bad json"),
  JsonParseError: () => new JsonParseError(FILE, "Unexpected token } in JSON at position 4"),
  MalformedMarketplaceCatalogError: () => new MalformedMarketplaceCatalogError(FILE, "bad", false),
  ManifestMigrationError: () => new ManifestMigrationError(FILE, "EACCES"),
  ManifestUnavailableError: () =>
    new ManifestUnavailableError("manifest-corrupted", { detail: "bad", path: FILE }),
  ManifestUnreadableError: () => new ManifestUnreadableError(FILE, "EACCES"),
  UnreadableBuiltCatalogError: () => new UnreadableBuiltCatalogError(FILE),
  UnreadableMarketplaceRegistryError: () =>
    new UnreadableMarketplaceRegistryError(FILE, "bad json"),
  UnreadableUserSourceReferencesError: () =>
    new UnreadableUserSourceReferencesError(FILE, "bad json"),
  UpdatePathEscapesPluginError: () => new UpdatePathEscapesPluginError("cursor", "p", FILE),
};

const ACTION = /\b(run|delete|repair|fix|restore|remove|check|retry|re-run|again)\b/i;

function errorSources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return errorSources(path);
    return name.endsWith(".error.ts") ? [path] : [];
  });
}

/** The classes whose own text declares a `path` property. */
function classesCarryingAPath(): string[] {
  return errorSources(join(CLI_ROOT, "src")).flatMap((file) =>
    readFileSync(file, "utf8")
      .split(/^export class /m)
      .slice(1)
      .filter((chunk) => /\bpath\??: string/.test(chunk.split(/^}/m)[0] ?? ""))
      .map((chunk) => chunk.slice(0, chunk.indexOf(" ")))
      .map((name) => `${name} (${relative(CLI_ROOT, file)})`)
  );
}

describe("the errors about a file", () => {
  it("has a sample for every error class that carries a path", () => {
    const missing = classesCarryingAPath().filter(
      (entry) => !((entry.split(" ")[0] ?? "") in SAMPLES)
    );

    expect(missing).toStrictEqual([]);
  });

  it.each(Object.entries(SAMPLES))("%s names the file and what to do", (_name, sample) => {
    const message = render(sample());

    expect(message).toContain(FILE);
    expect(message).toMatch(ACTION);
  });
});
