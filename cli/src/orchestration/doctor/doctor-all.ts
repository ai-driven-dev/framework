import {
  areScopesHealthy,
  isDoctorHealthy,
} from "../../contexts/installation/contract/doctor-verdict.model.js";
import type { GlobalExecutionError } from "../global-execution.js";
import { forEachCategory } from "../sync/for-each-category.js";
import type { DoctorReport } from "./doctor-report.js";
import type { RunDoctor } from "./run-doctor.use-case.js";

export interface DoctorAllResult {
  ai: DoctorReport | null;
  ide: DoctorReport | null;
  /** Plugin issues only. Plugins hang off AI tools, so the ai scope already carries them all. */
  pluginIssues: DoctorReport["pluginIssues"];
  healthy: boolean;
  errors: GlobalExecutionError[];
}

export type DoctorAll = (projectRoot: string, pluginName?: string) => Promise<DoctorAllResult>;

/** One category that cannot be checked never hides the other. */
export async function doctorAll(
  doctor: Pick<RunDoctor, "execute">,
  projectRoot: string,
  pluginName?: string
): Promise<DoctorAllResult> {
  const { results, errors } = await forEachCategory((category) =>
    doctor.execute({ projectRoot, category, pluginName })
  );
  const { ai, ide } = results;
  const pluginIssues = ai?.pluginIssues ?? [];
  const healthy = isDoctorHealthy({ pluginIssues, healthy: areScopesHealthy(ai, ide) }, pluginName);
  return { ai, ide, pluginIssues, healthy, errors };
}
