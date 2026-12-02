import { describe, expect, it } from "vitest";
import {
  followsRequestedSource,
  untouchedReason,
} from "../../../../../../src/contexts/host-registration/application/register/marketplace/marketplace-registration-guard.js";
import type { NativeCatalogProof } from "../../../../../../src/contexts/host-registration/application/register/native-catalog-proof.js";
import type { RegistrationRun } from "../../../../../../src/contexts/host-registration/application/register/registration-run.js";
import type { HostMarketplaceRegistryReading } from "../../../../../../src/contexts/host-registration/domain/reading/marketplace-registry-reading.js";
import type { NativeMarketplaceSource } from "../../../../../../src/contexts/host-registration/domain/record/native-marketplace-source.js";
import { CapturingLogger } from "../../../../../shared/testing/capturing-logger.fake.js";
import { catalogReadersOver } from "../../../../../shared/testing/catalog-readers.builder.js";
import { FakeHostActions } from "../../../../../shared/testing/fake-host-actions.fake.js";
import { InMemoryFileAdapter } from "../../../../../shared/testing/in-memory-file-adapter.fake.js";
import { registeredTools, TOOL } from "../../../../../shared/testing/registered-tools.builder.js";
import { FakeHostMarketplaceRegistry } from "../../../testing/fake-host-marketplace-registry.fake.js";

const DIR = "/built/aidd";
const REGISTRY: NativeMarketplaceSource = { kind: "registry", source: DIR };
const CLEAN: NativeCatalogProof = {
  canonical: true,
  hostReadable: true,
  sourceStatus: "owned",
  source: REGISTRY,
};

function runWith(registry: HostMarketplaceRegistryReading): RegistrationRun {
  const profile = registeredTools().aiProfileIfAny(TOOL.claude);
  if (profile === null) throw new Error("claude is an AI tool");
  const fs = new InMemoryFileAdapter({});
  return {
    toolId: TOOL.claude,
    profile,
    activator: new FakeHostActions({ available: true }),
    fs,
    catalogs: catalogReadersOver(fs),
    hosts: {
      marketplaceRegistry: new FakeHostMarketplaceRegistry(registry),
    },
    projectRoot: "/p",
    claims: {
      recorded: undefined,
      machine: async () => undefined,
      machineKept: false,
      persistedProject: async () => undefined,
    },
    userCacheRoot: () => "",
    platform: "linux",
    logger: new CapturingLogger(),
    warnings: [],
  };
}

const request = {
  builtDir: DIR,
  identity: { name: "aidd", pluginNames: [] },
  marketplace: { name: "aidd", scope: "project" as const },
};
const LINUX = { fs: new InMemoryFileAdapter({}), platform: "linux" };
const EMPTY = { location: "r", entries: new Map<string, string>() };
const HELD = { location: "r", entries: new Map([["aidd", DIR]]) };

describe("deciding whether a registration is left untouched", () => {
  it("lets the registration go on when the proof is clean and the host reads fine", async () => {
    expect(await untouchedReason(runWith(EMPTY), request, CLEAN)).toBeUndefined();
  });

  it("names the proof's reason when the host source is unproven", async () => {
    const proof = { ...CLEAN, sourceStatus: "unproven" as const, sourceReason: "no list" };
    expect(await untouchedReason(runWith(EMPTY), request, proof)).toMatch(
      /host source unproven \(no list\)/
    );
  });

  it("treats an owned status without a source as unproven", async () => {
    const proof = { ...CLEAN, source: undefined };
    expect(await untouchedReason(runWith(EMPTY), request, proof)).toMatch(
      /host source unproven \(unknown\)/
    );
  });

  it("leaves a same-name registration alone when no canonical claim backs it", async () => {
    const proof = { ...CLEAN, canonical: false };
    expect(await untouchedReason(runWith(HELD), request, proof)).toMatch(
      /without a canonical AIDD claim/
    );
  });

  it("does not call an absent name a collision when the claim is not canonical", async () => {
    const proof = { ...CLEAN, canonical: false };
    expect(await untouchedReason(runWith(EMPTY), request, proof)).toBeUndefined();
  });

  it("leaves the registration alone when the host registry cannot be read", async () => {
    const unreadable = { location: "r", unreadable: "EACCES" };
    expect(await untouchedReason(runWith(unreadable), request, CLEAN)).toMatch(
      /host registry is unreadable/
    );
  });

  it("accepts a registry that does not exist yet", async () => {
    const absent = { location: "r", absent: true as const };
    expect(await untouchedReason(runWith(absent), request, CLEAN)).toBeUndefined();
  });

  it("names the foreign ref the proof found on a source it does not own", async () => {
    const proof = { ...CLEAN, sourceStatus: "absent" as const, foreignRef: "x@aidd" };
    expect(await untouchedReason(runWith(EMPTY), request, proof)).toMatch(
      /foreign host ref 'x@aidd'/
    );
  });

  it("lets the registration go on over the person's own ref on an owned source", async () => {
    const proof = { ...CLEAN, foreignRef: "x@aidd" };
    expect(await untouchedReason(runWith(EMPTY), request, proof)).toBeUndefined();
  });

  it("names the unreadable plugin registry the proof carries", async () => {
    const proof = { ...CLEAN, unreadable: "EACCES" };
    expect(await untouchedReason(runWith(EMPTY), request, proof)).toMatch(
      /unreadable host plugin registry \(EACCES\)/
    );
  });

  it("leaves the registration alone when the host plugin registry was not read at all", async () => {
    const proof = { ...CLEAN, hostReadable: false };
    expect(await untouchedReason(runWith(EMPTY), request, proof)).toMatch(
      /collides with unreadable host plugin registry/
    );
  });
});

describe("checking the host follows the requested source", () => {
  it("follows a registry entry at the requested path", async () => {
    expect(await followsRequestedSource(LINUX, CLEAN, DIR)).toBe(true);
  });

  it("does not follow a registry entry at another path", async () => {
    expect(await followsRequestedSource(LINUX, CLEAN, "/other")).toBe(false);
  });

  it("does not follow a source the host does not prove as ours", async () => {
    expect(await followsRequestedSource(LINUX, { ...CLEAN, sourceStatus: "absent" }, DIR)).toBe(
      false
    );
    expect(await followsRequestedSource(LINUX, { ...CLEAN, source: undefined }, DIR)).toBe(false);
  });

  it("follows an effective-list entry only when its root is the path and its type local", async () => {
    const listed = (root: string, sourceType: string): NativeCatalogProof => ({
      ...CLEAN,
      source: { kind: "effective-list", source: DIR, root, sourceType },
    });
    expect(await followsRequestedSource(LINUX, listed(DIR, "local"), DIR)).toBe(true);
    expect(await followsRequestedSource(LINUX, listed("/elsewhere", "local"), DIR)).toBe(false);
    expect(await followsRequestedSource(LINUX, listed(DIR, "git"), DIR)).toBe(false);
  });

  it("follows a source the host spells through a symlink to the requested path", async () => {
    const fs = new InMemoryFileAdapter({ [`${DIR}/marketplace.json`]: "{}" });
    fs.setSymlink("/link", "/built");
    const linked: NativeCatalogProof = {
      ...CLEAN,
      source: { kind: "registry", source: "/link/aidd" },
    };
    expect(await followsRequestedSource({ fs, platform: "linux" }, linked, DIR)).toBe(true);
  });
});
