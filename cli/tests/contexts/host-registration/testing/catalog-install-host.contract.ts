import { afterEach, describe, expect, it } from "vitest";
import type { InstalledPlugin } from "../../../../src/contexts/host-registration/contract/verify/catalog-install.js";
import type { CatalogInstallHost } from "../../../../src/contexts/host-registration/ports/verify/catalog-install-host.js";

/** How the host's CLI behaves: not installed, installed and accepting, installed and refusing. */
export type CatalogInstallScenario = "absent" | "accepting" | "refusing";

export interface CatalogInstallSubject {
  readonly host: CatalogInstallHost;
  readonly marketplace: string;
  /** The one plugin an accepting host installs from its catalog, and the version it lists for it. */
  readonly installed: InstalledPlugin;
  dispose(): Promise<void>;
}

const SOURCE = { url: "https://example.test/catalog.git", ref: "v1.0.0" };

/**
 * What proving an install from a Git catalog asks of a host: it adds the catalog, installs a
 * plugin from it, says which version it holds, and a refusing host answers with a refusal rather
 * than quietly.
 */
export function describeCatalogInstallHostContract(
  subjectName: string,
  makeSubject: (scenario: CatalogInstallScenario) => Promise<CatalogInstallSubject>
): void {
  describe(`when the catalog install host is ${subjectName}`, () => {
    const opened: CatalogInstallSubject[] = [];

    afterEach(async () => {
      for (const subject of opened.splice(0).reverse()) await subject.dispose();
    });

    async function given(scenario: CatalogInstallScenario): Promise<CatalogInstallSubject> {
      const subject = await makeSubject(scenario);
      opened.push(subject);
      return subject;
    }

    it("is available when the host's CLI is installed", async () => {
      expect((await given("accepting")).host.isAvailable()).toBe(true);
    });

    it("is not available, without throwing, when it is not installed", async () => {
      expect((await given("absent")).host.isAvailable()).toBe(false);
    });

    it("lists the version of a plugin it installed from the catalog it added", async () => {
      const { host, installed, marketplace } = await given("accepting");

      expect([
        host.addGitMarketplace(SOURCE, "user"),
        host.enablePlugin(installed.ref, "user"),
      ]).toEqual([undefined, undefined]);
      expect(host.installedVersionsFrom(marketplace)).toStrictEqual(
        new Map([[installed.ref, installed.version]])
      );
    });

    it("lists nothing from a marketplace it holds no plugin of", async () => {
      const { host, installed } = await given("accepting");
      host.addGitMarketplace(SOURCE, "user");
      host.enablePlugin(installed.ref, "user");

      expect(host.installedVersionsFrom("another-marketplace")).toStrictEqual(new Map());
    });

    it("lists nothing at all, rather than an empty list, when the host cannot list", async () => {
      const { host, marketplace } = await given("refusing");

      expect(host.installedVersionsFrom(marketplace)).toBeUndefined();
    });

    it.each([
      ["adding a catalog", (host: CatalogInstallHost) => host.addGitMarketplace(SOURCE, "user")],
      ["installing a plugin", (host: CatalogInstallHost) => host.enablePlugin("p@m", "user")],
    ])("returns the typed refusal when a refusing host is asked for %s", async (_label, call) => {
      expect(call((await given("refusing")).host)).toMatchObject({ detail: expect.any(String) });
    });
  });
}
