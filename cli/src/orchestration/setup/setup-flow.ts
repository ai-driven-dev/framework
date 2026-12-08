import type { FrameworkSource } from "../../contexts/distribution/contract/framework-source.js";
import type { NativeActivationReport } from "../../contexts/installation/application/install/install-ai-tool.use-case.js";
import type { InstallToolsResult } from "../../contexts/installation/application/install/install-tools.use-case.js";
import type { ProjectContext } from "../../contexts/installation/contract/project-context.js";
import type { ToolId } from "../../shared/domain/tool.js";
import type { SetupFlow } from "./setup-flow.model.js";

export type ClaimFrameworkSource = () => Promise<void>;

/** The registration sequence is not the setup's own: composition hands it in. */
export type RegisterFrameworkSource = (
  flow: Pick<SetupFlow, "projectRoot" | "scope">,
  source: FrameworkSource | null
) => Promise<ClaimFrameworkSource | undefined>;

export interface SetupResult {
  readonly kind: "initialized" | "up-to-date";
  readonly install: InstallToolsResult;
  readonly activation: NativeActivationReport;
  readonly context?: ProjectContext;
  readonly globalPlugins?: readonly string[];
  /** A tool whose registration was refused or left untouched is absent. */
  readonly globalPluginsByTool?: ReadonlyMap<ToolId, readonly string[]>;
  /** Set by a global run: whether any tool holds the shared source's registration. A tool a host
   * drives does not count when that host refused or left it untouched. */
  readonly globalRegistered?: boolean;
}
