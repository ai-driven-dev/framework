import { describe, expect, it } from "vitest";
import { catalogSwitchConsent } from "../../src/composition/orchestration/marketplace-sync.js";
import { SilentPrompterAdapter } from "../../src/presentation/terminal/silent-prompter.adapter.js";

/** Answers every confirmation with `answer`, and records the questions it was asked. */
class AnsweringPrompter extends SilentPrompterAdapter {
  readonly asked: string[] = [];

  constructor(private readonly answer: boolean) {
    super();
  }

  override async confirm(message: string): Promise<boolean> {
    this.asked.push(message);
    return this.answer;
  }
}

describe("consenting to a catalog switch that loses plugin data", () => {
  it.each([
    ["a run told yes", "yes" as const, true, []],
    ["a run that asks, answered no", "ask" as const, false, ["Switch?"]],
    ["a run given no policy", undefined, false, []],
  ])("answers for %s", async (_case, catalogSwitch, consented, asked) => {
    const prompter = new AnsweringPrompter(catalogSwitch === "ask" ? false : true);

    expect(await catalogSwitchConsent({ catalogSwitch, prompter })("Switch?")).toBe(consented);
    expect(prompter.asked).toEqual(asked);
  });
});
