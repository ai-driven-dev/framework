import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { wireHostRegistration } from "../../../../../src/composition/contexts/host-registration.js";
import { inspectHostSource } from "../../../../../src/contexts/host-registration/application/read-host.js";
import { proveAddedSource } from "../../../../../src/contexts/host-registration/application/register/native-catalog-proof.js";
import { catalogOf } from "../../../../shared/testing/catalog-of.builder.js";
import { TOOL } from "../../../../shared/testing/registered-tools.builder.js";
import { setup } from "../../testing/registration-run.builder.js";
import { scratchDirectory } from "../../testing/scratch-directory.builder.js";

const { spawn, platform } = vi.hoisted(() => ({
  spawn: vi.fn(),
  platform: vi.fn<() => NodeJS.Platform>(),
}));
vi.mock("node:child_process", async (actual) => ({
  ...(await actual<typeof import("node:child_process")>()),
  spawnSync: spawn,
}));
vi.mock("node:os", async (actual) => ({
  ...(await actual<typeof import("node:os")>()),
  platform,
}));

const NAME = "aidd-framework";
const ROOT = String.raw`C:\Users\dev\.config\aidd\cache\built\current\aidd-framework\codex`;
const LOCAL_SOURCE = { sourceType: "local", source: ROOT };
const VERBATIM = `\\\\?\\${ROOT}`;

let scratch: Awaited<ReturnType<typeof scratchDirectory>>;

beforeEach(async () => {
  platform.mockReturnValue("win32");
  scratch = await scratchDirectory();
  vi.stubEnv("CODEX_HOME", scratch.dir);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await scratch.dispose();
});

function configFor(name: string, type: string, source: string): string {
  return `[marketplaces.${name}]\nsource_type = "${type}"\nsource = '${source}'\n`;
}

function listMarketplace(marketplaceSource?: typeof LOCAL_SOURCE): void {
  spawn.mockReturnValue({
    status: 0,
    stdout: JSON.stringify({ marketplaces: [{ name: NAME, root: ROOT, marketplaceSource }] }),
  });
}

it("proves a Windows Codex add when the list omits the configured verbatim source", async () => {
  const { dir } = scratch;
  await writeFile(join(dir, "config.toml"), configFor(NAME, "local", VERBATIM));
  listMarketplace();
  const sources = wireHostRegistration(catalogOf(), dir).marketplaceSources.get(TOOL.codex);
  const { run } = setup({ tool: TOOL.codex });
  const provenance = await proveAddedSource(
    { ...run, projectRoot: dir, hosts: { ...run.hosts, sources } },
    NAME,
    ROOT
  );

  expect(provenance).toEqual({ kind: "effective-list", root: ROOT, ...LOCAL_SOURCE });
  const recorded = { alias: NAME, hostName: NAME, ...(provenance && { provenance }) };
  expect(await inspectHostSource(sources, dir, recorded)).toEqual({
    status: "owned",
    current: provenance,
  });

  listMarketplace(LOCAL_SOURCE);
  expect(await inspectHostSource(sources, dir, recorded)).toEqual({
    status: "owned",
    current: provenance,
  });
});

it.each<[string, string | undefined, NodeJS.Platform?]>([
  ["a different directory", configFor(NAME, "local", `${VERBATIM}-other`)],
  ["a non-local source", configFor(NAME, "git", VERBATIM)],
  ["another marketplace", configFor("other", "local", VERBATIM)],
  ["malformed settings", "[marketplaces."],
  ["missing settings", undefined],
  ["a non-Windows host", configFor(NAME, "local", VERBATIM), "linux"],
])("keeps a bare list row unproven with %s", async (_case, config, host = "win32") => {
  platform.mockReturnValue(host);
  const { dir } = scratch;
  if (config !== undefined) await writeFile(join(dir, "config.toml"), config);
  listMarketplace();
  const sources = wireHostRegistration(catalogOf(), dir).marketplaceSources.get(TOOL.codex);

  expect((await sources?.read(dir))?.entries?.get(NAME)).toBeNull();
});
