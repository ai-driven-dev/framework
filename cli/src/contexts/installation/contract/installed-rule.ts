import type { AiToolId } from "../../../shared/domain/tool.js";

/** One rule as it sits installed in a project, read back rather than generated. */
export interface InstalledRule {
  readonly tool: AiToolId;
  /** Project-relative, `/`-separated, exactly as the scan found it. */
  readonly path: string;
  /** Never a frontmatter field: a rule's identity is where it sits, so two rules may state the same `name`. */
  readonly name: string;
  /** Empty rather than absent: a missing description is a rule that stated none. */
  readonly description: string;
  /** Absent when it names none, which means it applies everywhere, different from an empty list. */
  readonly paths?: readonly string[];
}
