import { type AxisValue, UNATTRIBUTED_REASONS } from "./usage-report.js";

/** `session`, `agent`, `tool` and `repository` always have a value; work with no task is unattributed, not absent. */
export const ABSENT_AXES = ["person", "model", "ticket"] as const;
export type AbsentAxis = (typeof ABSENT_AXES)[number];

/** The axes a flag names a value of. `day` is selected by the period, `total` by no filter. */
export const FILTER_AXES = [
  "task",
  "ticket",
  "person",
  "model",
  "agent",
  "session",
  "repository",
  "tool",
] as const;
export type FilterAxis = (typeof FILTER_AXES)[number];

/** `--unattributed`: one reason, or either. */
export const UNATTRIBUTED_SELECTORS = [...UNATTRIBUTED_REASONS, "any"] as const;
export type UnattributedSelector = (typeof UNATTRIBUTED_SELECTORS)[number];

export interface ReportFilters extends Readonly<Record<FilterAxis, string | null>> {
  readonly absent: AbsentAxis | null;
  readonly unattributed: UnattributedSelector | null;
}
export type FilterFlag = keyof ReportFilters;

export const NO_FILTERS: ReportFilters = {
  task: null,
  ticket: null,
  person: null,
  model: null,
  agent: null,
  session: null,
  repository: null,
  absent: null,
  unattributed: null,
  tool: null,
};

const isFilterFlag = (key: string): key is FilterFlag => Object.hasOwn(NO_FILTERS, key);
export const FILTER_FLAGS = Object.keys(NO_FILTERS).filter(isFilterFlag);

/** Every flag, in the envelope's order, `null` unless `given` names it; nothing else. */
export function filtersOf(given: Partial<ReportFilters>): ReportFilters {
  const filters = { ...NO_FILTERS };
  for (const flag of FILTER_FLAGS) {
    const value = given[flag];
    if (value !== undefined) Object.assign(filters, { [flag]: value });
  }
  return filters;
}

/** What a flag asks an axis to be: a row's value, or work with no task for either reason. */
export type Selector = AxisValue | { readonly kind: "unattributed-any" };
