import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AgentModelStore } from "../../../../src/contexts/installation/ports/agent-model-store.js";

export interface AgentModelStoreSubject {
  readonly store: AgentModelStore;
  dispose(): Promise<void>;
}

const RECORD = { path: "/p", written: { model: "x" }, previous: {}, created: true };

/** What the agent model store promises, stated once and run against every implementation of it. */
export function describeAgentModelStoreContract(
  subjectName: string,
  makeSubject: () => Promise<AgentModelStoreSubject>
): void {
  describe(`when the agent model store is ${subjectName}`, () => {
    let subject: AgentModelStoreSubject;
    beforeEach(async () => {
      subject = await makeSubject();
    });
    afterEach(async () => {
      await subject.dispose();
    });

    it("reads nothing as empty", async () => {
      expect(await subject.store.loadChoices()).toStrictEqual({ providers: {}, overrides: {} });
      expect(await subject.store.loadMainModels()).toStrictEqual({});
    });

    it("reads back the providers saved", async () => {
      await subject.store.saveChoices({
        providers: { claude: "anthropic", cursor: null },
        overrides: {},
      });

      expect(await subject.store.loadChoices()).toStrictEqual({
        providers: { claude: "anthropic", cursor: null },
        overrides: {},
      });
    });

    it("reads back the main models saved, apart from the providers", async () => {
      await subject.store.saveMainModels({ claude: RECORD });

      expect(await subject.store.loadMainModels()).toStrictEqual({ claude: RECORD });
      expect(await subject.store.loadChoices()).toStrictEqual({ providers: {}, overrides: {} });
    });

    it("reads back the tier overrides saved with the provider they apply to", async () => {
      const choices = {
        providers: { claude: "anthropic", cursor: "anthropic" },
        overrides: { claude: { smart: "claude-opus-9" } },
      };
      await subject.store.saveChoices(choices);

      expect(await subject.store.loadChoices()).toStrictEqual(choices);
    });

    it("reads back nothing once an empty set is saved over what was held", async () => {
      await subject.store.saveChoices({
        providers: { claude: "anthropic" },
        overrides: { claude: { smart: "x" } },
      });
      await subject.store.saveChoices({ providers: {}, overrides: {} });

      expect(await subject.store.loadChoices()).toStrictEqual({ providers: {}, overrides: {} });
    });
  });
}
