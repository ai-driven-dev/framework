import type { PluginSourceMatch } from "../../contexts/distribution/contract/plugin-source-match.js";
import { AmbiguousPluginMatchError } from "../orchestration.error.js";
import type { Prompter } from "../ports/prompter.js";

export interface WhichMatchQuestion {
  readonly pluginName: string;
  readonly matches: readonly PluginSourceMatch[];
  readonly interactive: boolean;
  readonly autoSelect: boolean;
}

export async function askWhichMatch(
  prompter: Prompter,
  question: WhichMatchQuestion
): Promise<PluginSourceMatch> {
  const [head, ...others] = question.matches;
  if (head !== undefined && others.length === 0) return head;
  if (head !== undefined && question.autoSelect) return head;
  if (!question.interactive) {
    throw new AmbiguousPluginMatchError(
      question.pluginName,
      question.matches.map((m) => m.marketplaceName)
    );
  }
  return prompter.select(
    `Multiple matches for '${question.pluginName}'. Select one:`,
    question.matches.map((m) => ({
      name: `${m.marketplaceName} — ${m.entry.version ?? "?"}`,
      value: m,
    }))
  );
}
