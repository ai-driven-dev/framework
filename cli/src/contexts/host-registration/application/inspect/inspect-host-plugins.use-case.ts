import type { AiToolId } from "../../../../shared/domain/tool.js";
import type {
  InspectedHost,
  InspectHostRegistrationRequest,
} from "../../contract/inspect-host-registration-request.js";
import type { NativeHostCatalog } from "../../contract/native-registration-spec.js";
import { answeredRegistry } from "../../domain/reading/host-registration-answers.js";
import type { HostActions } from "../../ports/host-actions.js";
import type { HostPluginRegistry } from "../../ports/host-plugin-registry.js";
import { reachableActivator } from "../reachable-activator.js";
import { pluginFinding } from "./host-registration-findings.js";
import type { HostRegistrationFinding } from "./inspect-host-registration-result.js";

/** Asks each host's plugin registry whether it carries the plugins aidd asked it to register.
 * `pluginRegistries` holds one reader per tool whose own CLI activates plugins. */
export class InspectHostPlugins {
  constructor(
    private readonly pluginRegistries: ReadonlyMap<AiToolId, HostPluginRegistry>,
    private readonly tools: NativeHostCatalog,
    private readonly activators: ReadonlyMap<string, HostActions>
  ) {}

  async execute(command: InspectHostRegistrationRequest): Promise<HostRegistrationFinding[]> {
    const findings: HostRegistrationFinding[] = [];
    for (const host of command.hosts) findings.push(...(await this.inspectHost(command, host)));
    return findings;
  }

  private async inspectHost(
    { projectRoot, scope }: InspectHostRegistrationRequest,
    host: InspectedHost
  ): Promise<HostRegistrationFinding[]> {
    const { tool } = host;
    const activation = this.tools.aiProfile(tool).nativeActivation();
    if (activation === undefined) return [];
    if (host.expectedPlugins.length === 0) return [];
    const reading = await this.pluginRegistries.get(tool)?.read(projectRoot);
    const answered = answeredRegistry(tool, reading, true);
    if ("detail" in answered)
      return [{ kind: "registry-unanswerable", tool, detail: answered.detail }];
    const differing = await reachableActivator(
      this.activators,
      activation.hostBinary()
    )?.refsDifferingFromCatalog(scope, projectRoot);
    return [
      ...host.expectedPlugins.flatMap((item) => pluginFinding(tool, item, answered)),
      ...(differing ?? [])
        .filter((ref) => host.expectedPlugins.some((expected) => expected.ref === ref))
        .map((ref) => ({ kind: "plugin-differs" as const, tool, ref })),
    ];
  }
}
