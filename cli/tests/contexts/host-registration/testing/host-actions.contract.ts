import { afterEach, describe, expect, it } from "vitest";
import type { HostActions } from "../../../../src/contexts/host-registration/ports/host-actions.js";

const GIT_CATALOG = { url: "https://example.test/catalogs.git", ref: "v1.2.3" };

/** How the host's CLI behaves: not installed, installed and accepting, installed and refusing. */
export type HostActionsScenario = "absent" | "accepting" | "refusing";

export interface HostActionsSubject {
  readonly actions: HostActions;
  dispose(): Promise<void>;
}

/** Availability never throws; an accepting host takes every call; a refusal is typed. */
export function describeHostActionsContract(
  subjectName: string,
  makeSubject: (scenario: HostActionsScenario) => Promise<HostActionsSubject>
): void {
  describe(`when the host actions are ${subjectName}`, () => {
    const opened: HostActionsSubject[] = [];

    afterEach(async () => {
      for (const subject of opened.splice(0).reverse()) await subject.dispose();
    });

    async function given(scenario: HostActionsScenario): Promise<HostActions> {
      const subject = await makeSubject(scenario);
      opened.push(subject);
      return subject.actions;
    }

    it("is available when the host's CLI is installed", async () => {
      expect((await given("accepting")).isAvailable()).toBe(true);
    });

    it("is not available, without throwing, when it is not installed", async () => {
      expect((await given("absent")).isAvailable()).toBe(false);
    });

    it("takes every call an accepting host is given", async () => {
      const actions = await given("accepting");

      expect([
        actions.addMarketplace("/srv/aidd/market", "project"),
        actions.enablePlugin("p@m", "project"),
        actions.uninstallPlugin("p@m", "project"),
        actions.upgradeMarketplaces("m"),
        actions.removeMarketplace("m", "project"),
        actions.addGitMarketplace(GIT_CATALOG, "project"),
      ]).toEqual([undefined, undefined, undefined, undefined, undefined, undefined]);
    });

    it.each([
      ["adding a marketplace", (a: HostActions) => a.addMarketplace("/srv/aidd/market", "project")],
      ["removing a marketplace", (a: HostActions) => a.removeMarketplace("m", "project")],
      ["adding a Git catalog", (a: HostActions) => a.addGitMarketplace(GIT_CATALOG, "project")],
      ["enabling a plugin", (a: HostActions) => a.enablePlugin("p@m", "project")],
      ["uninstalling a plugin", (a: HostActions) => a.uninstallPlugin("p@m", "project")],
    ])("returns the typed refusal when a refusing host is asked for %s", async (_label, call) => {
      const actions = await given("refusing");

      expect(call(actions)).toMatchObject({ detail: expect.any(String) });
    });
  });
}
