import { describe, expect, it } from "vitest";
import { registerMarketplace } from "../../../../../../src/contexts/host-registration/application/register/marketplace/register-marketplace.js";
import { registerHostedMarketplace } from "../../../../../../src/contexts/host-registration/application/register/marketplace/switch-catalog.js";
import { CatalogSwitchRefusedError } from "../../../../../../src/contexts/host-registration/contract/host-registration.error.js";
import type { NativeMarketplaceSource } from "../../../../../../src/contexts/host-registration/domain/record/native-marketplace-source.js";
import type { NativeMarketplaceSourceReading } from "../../../../../../src/contexts/host-registration/domain/record/native-marketplace-source-reading.js";
import type { AiToolId } from "../../../../../../src/shared/domain/tool.js";
import { FakeHostActions } from "../../../../../shared/testing/fake-host-actions.fake.js";
import { TOOL } from "../../../../../shared/testing/registered-tools.builder.js";
import { catalogAt, DIR, OWN, setup } from "../../../testing/registration-run.builder.js";

const URL = "https://example.test/catalogs.git";
const HOSTED = { url: URL, ref: "claude-models-v1.2.3" };
const SUBJECT = { name: "aidd", scope: "user" as const };
const heldAt = (ref: string): NativeMarketplaceSource => ({ kind: "git", source: URL, ref });
const recorded = (provenance: NativeMarketplaceSource) => ({
  machine: async () => ({
    marketplaces: [{ alias: "aidd", hostName: "aidd", provenance }],
    claimedRefs: [],
  }),
});
const neverAsked = async (): Promise<boolean> => {
  throw new Error("consent asked of a host whose removal loses nothing");
};

function hostOn(
  held: NativeMarketplaceSource | undefined,
  options: { tool?: AiToolId; consent?: (question: string) => Promise<boolean> } = {}
) {
  const activator = new FakeHostActions({ available: true, installed: ["a@aidd", "b@aidd"] });
  return setup({
    tool: options.tool,
    activator,
    sources: new Map(held === undefined ? [] : [["aidd", held]]),
    claims: held === undefined ? {} : recorded(held),
    files: catalogAt(DIR, ["a", "b"]),
    consent: options.consent,
  });
}

describe("registering a hosted catalog on a host that holds none", () => {
  it("adds it at its ref and claims the Git source the host then reads", async () => {
    const { run, activator } = hostOn(undefined);

    expect(await registerHostedMarketplace(run, { marketplace: SUBJECT, hosted: HOSTED })).toEqual({
      hostName: "aidd",
      provenance: heldAt(HOSTED.ref),
      addedThisRun: true,
    });
    expect(activator.addedGitMarketplaces).toEqual([HOSTED]);
  });
});

describe("registering a hosted catalog on a host already on it", () => {
  it("neither removes nor adds", async () => {
    const { run, activator } = hostOn(heldAt(HOSTED.ref));

    expect(await registerHostedMarketplace(run, { marketplace: SUBJECT, hosted: HOSTED })).toEqual({
      hostName: "aidd",
      provenance: heldAt(HOSTED.ref),
    });
    expect([activator.removedMarketplaces, activator.addedGitMarketplaces]).toEqual([[], []]);
  });
});

describe("switching claude from its local build to a hosted catalog", () => {
  it("says the loss, then asks, then removes, adds at the ref and reinstalls the plugins it held", async () => {
    const seenWhenAsked: unknown[] = [];
    const parts = hostOn(OWN, {
      consent: async (question) => {
        seenWhenAsked.push(question, [...parts.warnings], [...parts.activator.removedMarketplaces]);
        return true;
      },
    });

    await registerHostedMarketplace(parts.run, { marketplace: SUBJECT, hosted: HOSTED });

    expect(seenWhenAsked).toEqual([
      `Switch claude's catalogue 'aidd' to ${URL} at ${HOSTED.ref}?`,
      [
        `claude: catalogue 'aidd' moves to ${URL} at ${HOSTED.ref}; removing it first uninstalls its plugins and deletes their options, secrets and data, then they are installed again.`,
      ],
      [],
    ]);
    expect(parts.activator.removedMarketplaces).toEqual(["aidd"]);
    expect(parts.activator.addedGitMarketplaces).toEqual([HOSTED]);
    expect(parts.activator.enabledPlugins).toEqual(["a@aidd", "b@aidd"]);
  });

  it("refuses without consent and leaves the host as it was", async () => {
    const { run, activator } = hostOn(OWN, { consent: async () => false });

    await expect(
      registerHostedMarketplace(run, { marketplace: SUBJECT, hosted: HOSTED })
    ).rejects.toThrow(CatalogSwitchRefusedError);
    expect([activator.removedMarketplaces, activator.addedGitMarketplaces]).toEqual([[], []]);
  });
});

describe("switching a host whose removal loses no plugin data", () => {
  it("moves codex between releases of the hosted catalog without asking", async () => {
    const { run, activator } = hostOn(heldAt("codex-v1.2.3"), {
      tool: TOOL.codex,
      consent: neverAsked,
    });
    const hosted = { url: URL, ref: "codex-models-v1.2.3" };

    expect(await registerHostedMarketplace(run, { marketplace: SUBJECT, hosted })).toMatchObject({
      provenance: heldAt(hosted.ref),
      addedThisRun: true,
    });
    expect(activator.removedMarketplaces).toEqual(["aidd"]);
    expect(activator.addedGitMarketplaces).toEqual([hosted]);
  });
});

describe("registering a hosted catalog over a catalog AIDD does not own", () => {
  it("leaves it untouched and says so", async () => {
    const { run, activator, warnings } = setup({
      sources: new Map([["aidd", { kind: "registry", source: "/someone/else" }]]),
      consent: async () => true,
    });

    expect(
      await registerHostedMarketplace(run, { marketplace: SUBJECT, hosted: HOSTED })
    ).toBeUndefined();
    expect(activator.removedMarketplaces).toEqual([]);
    expect(warnings).toEqual([
      "claude: catalogue 'aidd' is held from a source AIDD does not own; left untouched.",
    ]);
  });
});

describe("registering the local build on a host this project put on a hosted catalog", () => {
  it("switches it back: removes the hosted catalog, adds the build, reinstalls", async () => {
    const { run, activator } = hostOn(heldAt(HOSTED.ref), { consent: async () => true });

    expect(
      await registerMarketplace(run, { marketplace: SUBJECT, builtDir: DIR, catalogClaims: [] })
    ).toEqual({ hostName: "aidd", provenance: OWN, addedThisRun: true });
    expect(activator.removedMarketplaces).toEqual(["aidd"]);
    expect(activator.addedMarketplaces).toEqual([DIR]);
    expect(activator.enabledPlugins).toEqual(["a@aidd", "b@aidd"]);
  });
});

describe("registering a hosted catalog the host cannot be shown to take", () => {
  const withSources = (
    run: ReturnType<typeof setup>["run"],
    read: () => Promise<NativeMarketplaceSourceReading>
  ) => ({ ...run, hosts: { ...run.hosts, sources: { read } } });

  it("adds nothing when the host's sources cannot be read", async () => {
    const { run, activator, warnings } = setup();

    expect(
      await registerHostedMarketplace(
        withSources(run, async () => ({ location: "host", unreadable: "list failed" })),
        { marketplace: SUBJECT, hosted: HOSTED }
      )
    ).toBeUndefined();
    expect(activator.addedGitMarketplaces).toEqual([]);
    expect(warnings).toEqual([
      "claude: catalogue 'aidd' host source unreadable; hosted catalogue left unregistered.",
    ]);
  });

  it("claims nothing when the host refuses the add", async () => {
    const { run, warnings } = setup({
      activator: new FakeHostActions({ available: true, conflictOnAdd: true }),
    });

    expect(
      await registerHostedMarketplace(run, { marketplace: SUBJECT, hosted: HOSTED })
    ).toBeUndefined();
    expect(warnings).toEqual([
      "Native plugin activation: register marketplace 'aidd' skipped: marketplace is already added from a different source",
    ]);
  });

  it("claims nothing when the host does not list the catalog it was told to add", async () => {
    const { run, activator, warnings } = setup();

    expect(
      await registerHostedMarketplace(
        withSources(run, async () => ({ location: "host", entries: new Map() })),
        { marketplace: SUBJECT, hosted: HOSTED }
      )
    ).toBeUndefined();
    expect(activator.addedGitMarketplaces).toEqual([HOSTED]);
    expect(warnings).toEqual([
      `claude: catalogue 'aidd' add returned but the host could not be proven to follow ${URL} at ${HOSTED.ref}; no AIDD claim or enablement recorded. Reconcile manually.`,
    ]);
  });
});
