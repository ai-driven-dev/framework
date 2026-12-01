import { describe, expect, it, vi } from "vitest";
import { CheckMarketplaceSource } from "../../../../../src/contexts/host-registration/application/check-marketplace-source.use-case.js";
import { InspectHostMarketplaceSources } from "../../../../../src/contexts/host-registration/application/inspect/inspect-host-marketplace-sources.use-case.js";
import type { InspectedHost } from "../../../../../src/contexts/host-registration/contract/inspect-host-registration-request.js";
import type { NativeMarketplaceSourceReading } from "../../../../../src/contexts/host-registration/domain/record/native-marketplace-source-reading.js";
import { catalogIdentityReader } from "../../../../../src/contexts/host-registration/infrastructure/marketplace/marketplace-registry-reader.js";
import type { HostMarketplaceRegistry } from "../../../../../src/contexts/host-registration/ports/host-marketplace-registry.js";
import type { HostMarketplaceSources } from "../../../../../src/contexts/host-registration/ports/host-marketplace-sources.js";
import { builtMarketplaceDir } from "../../../../../src/shared/domain/layout/aidd-layout.js";
import type { AiToolId } from "../../../../../src/shared/domain/tool.js";
import { InMemoryFileAdapter } from "../../../../shared/testing/in-memory-file-adapter.fake.js";
import { registeredTools, TOOL } from "../../../../shared/testing/registered-tools.builder.js";
import { FakeHostMarketplaceRegistry } from "../../testing/fake-host-marketplace-registry.fake.js";

const MARKETPLACE_LOCATION = "/home/.claude/plugins/known_marketplaces.json";
const NAME = "aidd-framework";
const CACHE_ROOT = "/home/.config/aidd";
const PROJECT_ROOT = "/project";

function inspector(
  parts: {
    fs?: InMemoryFileAdapter;
    marketplaceRegistries?: ReadonlyMap<AiToolId, HostMarketplaceRegistry>;
    marketplaceSources?: ReadonlyMap<AiToolId, HostMarketplaceSources>;
  } = {}
) {
  const fs = parts.fs ?? new InMemoryFileAdapter();
  return new InspectHostMarketplaceSources(
    catalogIdentityReader(fs),
    new CheckMarketplaceSource(fs, catalogIdentityReader(fs)),
    {
      marketplaceRegistry: (tool) => parts.marketplaceRegistries?.get(tool),
      sources: (tool) => parts.marketplaceSources?.get(tool),
    },
    "linux",
    registeredTools()
  );
}

async function inspect(subject: InspectHostMarketplaceSources, ...hosts: readonly InspectedHost[]) {
  return {
    findings: await subject.execute({
      projectRoot: PROJECT_ROOT,
      userCacheRoot: CACHE_ROOT,
      scope: "project",
      hosts,
    }),
  };
}

describe("inspecting where a host's marketplace registry points", () => {
  function catalog(fs: InMemoryFileAdapter, dir: string, ...pluginNames: string[]) {
    fs.setFile(
      `${dir}/.claude-plugin/marketplace.json`,
      JSON.stringify({ name: NAME, plugins: pluginNames.map((name) => ({ name })) })
    );
  }

  function inspectingSources(fs: InMemoryFileAdapter, registered: string) {
    return inspect(
      inspector({
        fs,
        marketplaceRegistries: new Map([
          [
            TOOL.claude,
            new FakeHostMarketplaceRegistry({
              location: MARKETPLACE_LOCATION,
              entries: new Map([[NAME, registered]]),
            }),
          ],
        ]),
      }),
      { tool: TOOL.claude, expectedPlugins: [], marketplaces: [{ name: NAME, builtDir: "/built" }] }
    );
  }

  it("words the plugins a registered catalog differs from the requested one by", async () => {
    const fs = new InMemoryFileAdapter();
    catalog(fs, "/built", "aidd-dev", "aidd-vcs");
    catalog(fs, "/registered", "aidd-dev");

    const { findings } = await inspectingSources(fs, "/registered");

    expect(findings).toEqual([
      {
        kind: "source-conflict",
        tool: TOOL.claude,
        name: NAME,
        location: MARKETPLACE_LOCATION,
        registeredSource: "/registered",
        requestedSource: "/built",
        pluginDiff: expect.stringContaining("aidd-vcs"),
      },
    ]);
  });

  it("reports nothing when the registered catalog carries the requested plugins", async () => {
    const fs = new InMemoryFileAdapter();
    catalog(fs, "/built", "aidd-dev");
    catalog(fs, "/registered", "aidd-dev");

    const { findings } = await inspectingSources(fs, "/registered");

    expect(findings).toEqual([]);
  });

  it("reports nothing when the requested catalog's identity cannot be read", async () => {
    const fs = new InMemoryFileAdapter();
    catalog(fs, "/registered", "aidd-dev");

    const { findings } = await inspectingSources(fs, "/registered");

    expect(findings).toEqual([]);
  });

  it("reports nothing for a host with no marketplace registry reader", async () => {
    const fs = new InMemoryFileAdapter();
    catalog(fs, "/built", "aidd-dev", "aidd-vcs");

    const { findings } = await inspect(inspector({ fs }), {
      tool: TOOL.claude,
      expectedPlugins: [],
      marketplaces: [{ name: NAME, builtDir: "/built" }],
    });

    expect(findings).toEqual([]);
  });
});

describe("inspecting a host's effective marketplace listing", () => {
  const alias = "local-alias";
  const current = "5.9.0";
  const previous = "5.7.0";
  const location = "plugin marketplace list --json";
  const source = (version: string) => `${CACHE_ROOT}/cache/built/${version}/${alias}/${TOOL.codex}`;

  function inspectEffective(reading: NativeMarketplaceSourceReading) {
    const builtDir = source(current);
    const fs = new InMemoryFileAdapter({
      [`${builtDir}/.agents/plugins/marketplace.json`]: JSON.stringify({ name: NAME, plugins: [] }),
    });
    const listing: HostMarketplaceSources = { read: async () => reading };
    return inspect(inspector({ fs, marketplaceSources: new Map([[TOOL.codex, listing]]) }), {
      tool: TOOL.codex,
      expectedPlugins: [],
      marketplaces: [{ name: alias, builtDir }],
    });
  }

  function effectiveListing(
    registered: string,
    evidence: { root?: string; sourceType?: string } = {}
  ): NativeMarketplaceSourceReading {
    return {
      location,
      entries: new Map([
        [
          NAME,
          {
            kind: "effective-list",
            root: evidence.root ?? registered,
            sourceType: evidence.sourceType ?? "local",
            source: registered,
          },
        ],
      ]),
    };
  }

  it.each([
    [previous, "version-ahead"],
    ["5.10.0", "version-behind"],
  ] as const)("reports the effective build %s under its catalog name", async (version, kind) => {
    const registered = source(version);
    await expect(inspectEffective(effectiveListing(registered))).resolves.toEqual({
      findings: [
        {
          kind: "source-drift",
          tool: TOOL.codex,
          found: {
            name: NAME,
            location,
            registeredSource: registered,
            requestedSource: source(current),
            drift: {
              kind,
              registeredVersion: version,
              requestedVersion: current,
            },
          },
        },
      ],
    });
  });

  it("reports nothing when a host's effective source is current", async () => {
    await expect(inspectEffective(effectiveListing(source(current)))).resolves.toEqual({
      findings: [],
    });
  });

  it("reports no migration finding for an effective source in a pre-migration project cache", async () => {
    const legacy = builtMarketplaceDir(PROJECT_ROOT, alias, TOOL.codex);

    await expect(inspectEffective(effectiveListing(legacy))).resolves.toEqual({ findings: [] });
  });

  it.each([
    ["names a nonlocal source", { sourceType: "git" }],
    ["names a root outside the registered source", { root: "/unrelated" }],
  ] as const)("reports nothing when a listing %s", async (_label, evidence) => {
    await expect(inspectEffective(effectiveListing(source(previous), evidence))).resolves.toEqual({
      findings: [],
    });
  });

  it.each([
    ["unreadable", { location, unreadable: "unsupported output" }],
    ["unproven", { location, entries: new Map([[NAME, null]]) }],
  ] as const)("reports nothing for an %s effective source", async (_label, reading) => {
    await expect(inspectEffective(reading)).resolves.toEqual({ findings: [] });
  });

  it("does not ask the host to list marketplaces without a build to compare", async () => {
    const read = vi
      .fn<HostMarketplaceSources["read"]>()
      .mockResolvedValue(effectiveListing(source(previous)));
    const subject = inspector({ marketplaceSources: new Map([[TOOL.codex, { read }]]) });

    await expect(
      inspect(subject, { tool: TOOL.codex, expectedPlugins: [], marketplaces: [] })
    ).resolves.toEqual({ findings: [] });
    expect(read).not.toHaveBeenCalled();
  });

  it("reports nothing for a build of a host with no native marketplace activation", async () => {
    await expect(
      inspect(inspector(), {
        tool: TOOL.kimi,
        expectedPlugins: [],
        marketplaces: [{ name: NAME, builtDir: "/built" }],
      })
    ).resolves.toEqual({ findings: [] });
  });
});
