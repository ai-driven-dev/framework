import type { ToolCatalog } from "../../../contexts/tools/contract/tool-catalog.js";
import type { TierChoice } from "../../../contexts/tools/contract/tool-profile.js";
import type { SetAgentModels } from "../../../orchestration/agent-models/set-agent-models.use-case.js";
import type { AiToolId } from "../../../shared/domain/tool.js";
import type { Output } from "../../terminal/output.model.js";
import { EVERY_PROJECT } from "../wording.js";

export interface AgentModelsReport {
  output: Output;
  catalog: ToolCatalog;
  provider: string | undefined;
  hosts: readonly AiToolId[];
  main: Awaited<ReturnType<SetAgentModels["execute"]>>;
  agentsOnly?: boolean;
  /** The model ids chosen for tiers, over the preset's. */
  overrides?: Readonly<Record<string, string>>;
  /** No provider was named: each tool kept its own, which `main.chosen` says. */
  keepSaved?: boolean;
}

function reportHostModels(
  { output, catalog, main, agentsOnly, overrides }: AgentModelsReport,
  host: AiToolId,
  provider: string
): void {
  const models = catalog.aiProfile(host).agentModels();
  if (models === null) return;
  const skipped = main.skipped.some((entry) => entry.host === host);
  const written = main.changed.findLast((entry) => entry.host === host);
  const { model, effort } = models.mainModel(provider, overrides);
  const effortShown = effort === undefined ? "" : ` (${effort})`;
  if (!skipped && agentsOnly !== true) {
    output.info(
      written === undefined
        ? `  ${host} main session: not managed by aidd, still the IDE's choice`
        : `  ${host} main session: ${model}${effortShown}, written in ${written.path}`
    );
  }
  for (const group of models.roleModels(provider, overrides)) {
    output.info(`  ${host} ${group.roles.join(", ")}: ${group.model} (${group.effort})`);
  }
}

export function reportAgentModels(report: AgentModelsReport): void {
  const { output, provider, main } = report;
  const unchanged = report.agentsOnly === true ? "; main session unchanged" : "";
  if (report.keepSaved === true) reportKeptModels(report, unchanged);
  else if (provider === undefined) reportRestoredModels(report, unchanged);
  else reportConfiguredModels(report, provider, unchanged);
  for (const { host, path, reason } of main.skipped) {
    output.warn(`${host} main session left as it is in ${path}: ${reason}.`);
  }
  reportModelCaveats(report);
  output.info(
    main.reinstalled.length > 0
      ? `Agents updated: ${main.reinstalled.join(", ")}.`
      : "Agents installed later get these models too."
  );
  output.info(
    `Other projects follow at their next install; to update the agents they already have, run \`${repeatedRun(report)}\` there.`
  );
}

function repeatedRun({
  hosts,
  provider,
  keepSaved,
  agentsOnly,
  overrides,
}: AgentModelsReport): string {
  const named = keepSaved === true ? "" : ` --provider ${provider ?? "none"}`;
  const chosen = Object.entries(overrides ?? {});
  const tiers =
    chosen.length === 0 ? "" : ` --model ${chosen.map(([t, id]) => `${t}=${id}`).join(",")}`;
  return `aidd setup --ide ${hosts.join(",")}${named}${tiers}${agentsOnly === true ? " --agents-only" : ""}`;
}

/** What a person should know about the models they pinned, each host on the provider it runs. */
function reportModelCaveats(report: AgentModelsReport): void {
  for (const host of report.hosts) {
    for (const warning of hostCaveats(report, host)) report.output.warn(warning);
  }
}

function hostCaveats(
  { catalog, provider, main, overrides }: AgentModelsReport,
  host: AiToolId
): string[] {
  const pinned = provider ?? main.chosen.get(host);
  const models = catalog.aiProfile(host).agentModels();
  if (pinned === undefined || models === null) return [];
  const refused = `${host}: some plans refuse an agent that pins a model. If agents fail with 'model is not supported', run \`aidd setup --ide ${host} --provider none\`.`;
  return [
    ...overrideWarnings(host, models.tierChoices(pinned), overrides),
    ...(models.pinRefusedOnSomePlans() ? [refused] : []),
  ];
}

function overrideWarnings(
  host: AiToolId,
  tiers: readonly TierChoice[],
  overrides: Readonly<Record<string, string>> | undefined
): string[] {
  return Object.entries(overrides ?? {}).flatMap(([tier, id]) => {
    const choice = tiers.find((candidate) => candidate.tier === tier);
    if (choice === undefined) {
      return [`${host}: ${tier} ignored, the main-session model stays yours.`];
    }
    return choice.known.includes(id)
      ? []
      : [
          `${host}: ${id} is no ${tier} model in the table (${choice.known.join(", ")}); it is installed anyway.`,
        ];
  });
}

function reportRestoredModels({ output, hosts, main }: AgentModelsReport, unchanged: string): void {
  output.success(`${hosts.join(", ")}: the agents run on the IDE's model again${unchanged}.`);
  for (const { host, path } of main.changed)
    output.info(`  ${host} main session: restored in ${path}`);
}

function reportConfiguredModels(
  report: AgentModelsReport,
  provider: string,
  unchanged: string
): void {
  report.output.success(`Models on ${provider}, ${EVERY_PROJECT}${unchanged}:`);
  for (const host of report.hosts) reportHostModels(report, host, provider);
}

function reportKeptModels(report: AgentModelsReport, unchanged: string): void {
  report.output.success(
    `Models on each tool's saved choice, else its first provider, ${EVERY_PROJECT}${unchanged}:`
  );
  for (const host of report.hosts) {
    const provider = report.main.chosen.get(host);
    if (provider === undefined) {
      report.output.info(`  ${host} on the IDE's model`);
      continue;
    }
    report.output.info(`  ${host} on ${provider}`);
    reportHostModels(report, host, provider);
  }
}
