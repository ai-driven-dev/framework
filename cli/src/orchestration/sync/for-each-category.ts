import { InputRequiredError } from "../../shared/domain/shared.error.js";
import type { ToolCategory } from "../../shared/domain/tool.js";
import type { GlobalExecutionError } from "../global-execution.js";

const CATEGORIES: readonly ToolCategory[] = ["ai", "ide"];

export interface CategoryRuns<T> {
  results: Record<ToolCategory, T | null>;
  errors: GlobalExecutionError[];
}

/** A question nobody can answer is no category's failure: it stops the run. */
export async function forEachCategory<T>(
  run: (category: ToolCategory) => Promise<T>
): Promise<CategoryRuns<T>> {
  const errors: GlobalExecutionError[] = [];
  const results: Record<ToolCategory, T | null> = { ai: null, ide: null };
  for (const category of CATEGORIES) {
    try {
      results[category] = await run(category);
    } catch (err) {
      if (err instanceof InputRequiredError) throw err;
      errors.push({ scope: category, error: err });
    }
  }
  return { results, errors };
}
