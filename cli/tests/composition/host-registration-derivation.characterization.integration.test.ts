import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  nativeRegistrationsOf,
  wireHostRegistration,
} from "../../src/composition/contexts/host-registration.js";
import { DuplicateToolIdError } from "../../src/contexts/tools/contract/errors/tools.error.js";
import { UnregisteredToolError } from "../../src/shared/domain/shared.error.js";
import { listContractOf } from "../contexts/host-registration/testing/list-command-contract.builder.js";
import { catalogOf, registeredConfig } from "../shared/testing/catalog-of.builder.js";
import { NO_ENVIRONMENT } from "../shared/testing/no-environment.fake.js";
import { TOOL } from "../shared/testing/registered-tools.builder.js";
import { removeTree } from "../shared/testing/remove-tree.builder.js";

const spawn = vi.hoisted(() => vi.fn());
vi.mock("node:child_process", async (actual) => ({
  ...(await actual<typeof import("node:child_process")>()),
  spawnSync: spawn,
}));

/** Written before the derivation moves, so a path or a kind that drifts goes red here. */
const PROJECT = "/repo/mine";

let home: string;

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "aidd-host-registry-derivation-"));
});

afterEach(async () => {
  await removeTree(home);
});

async function write(relative: string, content: string): Promise<void> {
  const path = join(home, relative);
  await mkdir(join(path, ".."), { recursive: true });
  await writeFile(path, content, "utf8");
}

describe("the plugin registry readers", () => {
  it("are keyed by the three native tools, and by no other", () => {
    expect(
      [
        ...wireHostRegistration(catalogOf(), {
          home: () => home,
          env: NO_ENVIRONMENT,
        }).pluginRegistries.keys(),
      ].sort()
    ).toStrictEqual(["claude", "codex", "copilot"]);
  });

  it.each([
    [TOOL.claude, join(".claude", "plugins", "installed_plugins.json")],
    [TOOL.codex, join(".codex", "config.toml")],
    [TOOL.copilot, join(".copilot", "settings.json")],
  ] as const)("read %s from its own registry file under the home", async (tool, relative) => {
    const reading = await wireHostRegistration(catalogOf(), {
      home: () => home,
      env: NO_ENVIRONMENT,
    })
      .pluginRegistries.get(tool)
      ?.read(PROJECT);

    expect(reading).toStrictEqual({ location: join(home, relative), absent: true });
  });

  it("read codex from the home's .codex even when CODEX_HOME names another directory", async () => {
    const previous = process.env.CODEX_HOME;
    process.env.CODEX_HOME = join(home, "elsewhere");
    try {
      const reading = await wireHostRegistration(catalogOf(), {
        home: () => home,
        env: NO_ENVIRONMENT,
      })
        .pluginRegistries.get(TOOL.codex)
        ?.read(PROJECT);

      expect(reading?.location).toBe(join(home, ".codex", "config.toml"));
    } finally {
      if (previous === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = previous;
    }
  });

  it("read claude as a JSON object of entries keyed by ref, each carrying its scope", async () => {
    await write(
      join(".claude", "plugins", "installed_plugins.json"),
      JSON.stringify({ plugins: { "a@m": [{ scope: "user" }] } })
    );

    const reading = await wireHostRegistration(catalogOf(), {
      home: () => home,
      env: NO_ENVIRONMENT,
    })
      .pluginRegistries.get(TOOL.claude)
      ?.read(PROJECT);

    expect(reading?.refs?.get("a@m")).toStrictEqual({ enabled: true, scope: "user" });
  });

  it("read codex as TOML plugin tables carrying an enabled flag and no scope", async () => {
    await write(join(".codex", "config.toml"), '[plugins."a@m"]\nenabled = false\n');

    const reading = await wireHostRegistration(catalogOf(), {
      home: () => home,
      env: NO_ENVIRONMENT,
    })
      .pluginRegistries.get(TOOL.codex)
      ?.read(PROJECT);

    expect(reading?.refs?.get("a@m")).toStrictEqual({ enabled: false });
  });

  it("read copilot as a JSON enabledPlugins map of booleans", async () => {
    await write(
      join(".copilot", "settings.json"),
      JSON.stringify({ enabledPlugins: { "a@m": false } })
    );

    const reading = await wireHostRegistration(catalogOf(), {
      home: () => home,
      env: NO_ENVIRONMENT,
    })
      .pluginRegistries.get(TOOL.copilot)
      ?.read(PROJECT);

    expect(reading?.refs?.get("a@m")).toStrictEqual({ enabled: false });
  });
});

describe("the marketplace registry readers", () => {
  it("are keyed by claude alone", () => {
    expect([
      ...wireHostRegistration(catalogOf(), {
        home: () => home,
        env: NO_ENVIRONMENT,
      }).marketplaceRegistries.keys(),
    ]).toStrictEqual(["claude"]);
  });

  it("read claude from known_marketplaces.json under the home, keyed by name", async () => {
    const reader = wireHostRegistration(catalogOf(), {
      home: () => home,
      env: NO_ENVIRONMENT,
    }).marketplaceRegistries.get(TOOL.claude);
    expect(await reader?.read()).toStrictEqual({
      location: join(home, ".claude", "plugins", "known_marketplaces.json"),
      absent: true,
    });

    await write(
      join(".claude", "plugins", "known_marketplaces.json"),
      JSON.stringify({ m: { installLocation: join(home, "gone") } })
    );

    const reading = await reader?.read();
    expect(reading?.entries).toStrictEqual(new Map([["m", join(home, "gone")]]));
  });
});

describe("the native activators", () => {
  it("are keyed by the binary each activation declares", () => {
    expect(
      [
        ...wireHostRegistration(catalogOf(), {
          home: () => home,
          env: NO_ENVIRONMENT,
        }).hostActions.keys(),
      ].sort()
    ).toStrictEqual(["claude", "codex", "copilot"]);
  });
});

describe("the marketplace source list contracts", () => {
  it.each([TOOL.codex, TOOL.copilot] as const)(
    "ask %s's own binary for its marketplace list as JSON",
    (binary) => {
      const contract = listContractOf(binary);
      expect(contract.binary).toBe(binary);
      expect(contract.args).toStrictEqual(["plugin", "marketplace", "list", "--json"]);
    }
  );

  it("read codex's list as rows carrying a marketplaceSource, an effective-list source", () => {
    const entries = listContractOf(TOOL.codex).parse?.(
      JSON.stringify({
        marketplaces: [
          { name: "m", root: "/r", marketplaceSource: { sourceType: "local", source: "/s" } },
          { name: "n", root: "/r" },
        ],
      })
    );

    expect(entries).toStrictEqual(
      new Map([
        ["m", { kind: "effective-list", root: "/r", sourceType: "local", source: "/s" }],
        ["n", { kind: "effective-list", root: "/r", sourceType: "local", source: "/r" }],
      ])
    );
  });

  it("read copilot's list as name and source rows, only a Local source being proven", () => {
    const entries = listContractOf(TOOL.copilot).parse?.(
      JSON.stringify([
        { name: "m", source: "Local: /s" },
        { name: "n", source: "GitHub: o/r" },
      ])
    );

    expect(entries).toStrictEqual(
      new Map([
        ["m", { kind: "effective-list", root: "/s", sourceType: "local", source: "/s" }],
        ["n", null],
      ])
    );
  });

  it("word each refusal after its own tool", () => {
    expect(listContractOf(TOOL.codex).unavailableMessage).toBe(
      "Codex marketplace list --json unavailable; inspect the host CLI and retry"
    );
    expect(listContractOf(TOOL.copilot).unavailableMessage).toBe(
      "Copilot CLI marketplace list --json unavailable; upgrade to a supported binary and retry"
    );
    expect(listContractOf(TOOL.copilot).unverifiedMessage).toBe(
      "Copilot CLI marketplace list --json output shape is not verified; upgrade to a supported binary and reconcile manually"
    );
  });

  it("name the tool in each parse refusal, so a reader taken from a declaration keeps the wording", () => {
    const codex = listContractOf(TOOL.codex).parse;
    const copilot = listContractOf(TOOL.copilot).parse;

    expect(() => codex?.("{}")).toThrow("unexpected Codex JSON shape");
    expect(() => codex?.('{"marketplaces":[{"name":""}]}')).toThrow(
      "ambiguous Codex marketplace JSON row"
    );
    expect(() =>
      codex?.('{"marketplaces":[{"name":"m","root":"/r","marketplaceSource":{}}]}')
    ).toThrow("unproven Codex marketplace source shape");
    expect(() => copilot?.("{}")).toThrow("unexpected Copilot JSON shape");
    expect(() => copilot?.("[1]")).toThrow("ambiguous Copilot JSON row");
    expect(() => copilot?.('[{"name":"","source":""}]')).toThrow(
      "ambiguous Copilot marketplace JSON row"
    );
  });
});

describe("the native registrations the catalog is asked about", () => {
  it("leave a tool the catalog does not register without a driver", () => {
    const withoutClaude = catalogOf(
      catalogOf()
        .sortedIds()
        .filter((id) => id !== "claude")
        .map((id) => registeredConfig(id))
    );

    const wired = wireHostRegistration(withoutClaude, { home: () => home, env: NO_ENVIRONMENT });

    expect([...wired.hostActions.keys()].sort()).toStrictEqual(["codex", "copilot"]);
    expect(wired.marketplaceRegistries.size).toBe(0);
  });

  it("refuse a tool the catalog calls native when no registration backs it", () => {
    expect(() =>
      wireHostRegistration(catalogOf(), { home: () => home, env: NO_ENVIRONMENT }, new Map())
    ).toThrow(UnregisteredToolError);
  });

  it("refuse two profiles declaring the same id", () => {
    const claude = registeredConfig(TOOL.claude);

    expect(() => nativeRegistrationsOf([claude, claude])).toThrow(DuplicateToolIdError);
  });
});

describe("the marketplace source readers", () => {
  it("give codex's Git catalog the ref kept in the config CODEX_HOME names", async () => {
    await write(
      join("elsewhere", "config.toml"),
      '[marketplaces.aidd-framework]\nsource_type = "git"\nref = "codex-models-v1.2.3"\n'
    );
    spawn.mockReturnValue({
      status: 0,
      stdout: JSON.stringify({
        marketplaces: [
          {
            name: "aidd-framework",
            root: join(home, "elsewhere", ".tmp"),
            marketplaceSource: { sourceType: "git", source: "https://example.test/c.git" },
          },
        ],
      }),
    });

    const reading = await wireHostRegistration(catalogOf(), {
      home: () => home,
      env: (name) => (name === "CODEX_HOME" ? join(home, "elsewhere") : undefined),
    })
      .marketplaceSources.get(TOOL.codex)
      ?.read(PROJECT);

    expect(reading?.entries?.get("aidd-framework")).toStrictEqual({
      kind: "git",
      source: "https://example.test/c.git",
      ref: "codex-models-v1.2.3",
    });
  });
});
