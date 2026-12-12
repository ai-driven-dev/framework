import type { AiToolId, IdeToolId } from "../../../../shared/domain/tool.js";
import type {
  FrameworkBuildMode,
  ShippedConfig,
  TierOverrides,
} from "../../contract/tool-profile.js";
import type { AiTool, IdeToolConfig, ProfileSections } from "../profile.js";
import { contractOf, type DeclaredContract, type ToolFormats } from "./contract-builders.js";
import { type BuiltSections, buildSections, type DeclaredSections } from "./declared-sections.js";
import {
  aiConfigWrites,
  configAnswers,
  configAssetNamed,
  deliveryAnswers,
  pathAnswers,
  pluginsOf,
  sectionReader,
  settingsOf,
  settingsWrites,
  signalDirectoryOf,
} from "./profile-answers.js";
import {
  refuseDirectory,
  refuseDisagreeingPlugin,
  refuseDisagreeingShippedConfig,
  refuseUnknownSections,
  refuseWithoutBuildContract,
} from "./profile-refusals.js";
import type { AiToolSpec, IdeToolSpec } from "./tool-spec.js";
import { ToolSuffix } from "./tool-suffix.js";

/** An object literal lacks the private field, so a profile cannot skip the factory's refusals. */
export declare class ProfileBrand {
  private readonly profileBrand: true;
}

/** Each declared contract, built on first ask by the builder its kind names. */
function contractsOf(
  { buildContracts, hooks }: Pick<AiToolSpec<DeclaredSections>, "buildContracts" | "hooks">,
  formats: ToolFormats
): AiTool["buildContracts"] {
  const { marketplace, flat } = buildContracts;
  // A handler's `if` ships only where the host tests it before starting the handler.
  const built = (declared: DeclaredContract) => {
    const contract = contractOf(declared, formats);
    if (hooks?.honoursCondition !== true) return contract;
    return () => ({ ...contract(), keepsConditionedHooks: true as const });
  };
  return {
    ...(marketplace && { marketplace: built(marketplace) }),
    ...(flat && { flat: built(flat) }),
  };
}

function contractFor(
  toolId: string,
  contracts: AiTool["buildContracts"],
  capabilities: ProfileSections
) {
  return (mode: FrameworkBuildMode, provider?: string, overrides?: TierOverrides) => {
    const contract = contracts[mode]?.() ?? null;
    if (contract === null || provider === undefined) return contract;
    if (capabilities.models === undefined) {
      throw new Error(`No agent provider is supported for "${toolId}".`);
    }
    return capabilities.models.withAgentModels(contract, toolId, {
      provider,
      ...(overrides === undefined ? {} : { overrides }),
    });
  };
}

/** What the tool answers from its declared sections. */
function capabilityAnswers(spec: AiToolSpec<DeclaredSections>, capabilities: ProfileSections) {
  const plugins = pluginsOf(capabilities);
  const models = capabilities.models?.answersFor(spec.toolId) ?? null;
  return {
    distributionPaths: (kind: "manifest" | "marketplace") => spec.distributionProbes?.[kind] ?? [],
    ...pathAnswers(spec.directory, capabilities),
    configWrites: () => aiConfigWrites(capabilities),
    plugins: () => plugins,
    supportsUserScopeActivation: () => plugins?.copiesFilesGlobally() ?? false,
    markdownSection: (kind: "commands" | "agents" | "rules") => capabilities[kind] ?? null,
    declaresSkills: () => capabilities.skills !== undefined,
    agentModels: () => models,
    ...configAnswers(spec.configAssets, capabilities),
    ...deliveryAnswers(spec.displayName, capabilities),
    signalDirectoryIn: (projectRoot: string) => signalDirectoryOf(spec.signalDir, projectRoot),
  };
}

/** A tool from its declaration; `formats` holds the codecs its declarations name by format. */
export function defineAiTool<S extends DeclaredSections>(
  spec: AiToolSpec<S>,
  formats: ToolFormats = {}
): AiTool<BuiltSections<S>> & ProfileBrand {
  const { toolId, capabilities: declared, buildContracts: _, ...fields } = spec;
  refuseDirectory(toolId, spec.directory);
  const { value: toolSuffix } = new ToolSuffix(spec.toolSuffix);
  refuseWithoutBuildContract(toolId, spec.buildContracts);
  const contracts = contractsOf(spec, formats);
  const capabilities = buildSections(declared, { directory: spec.directory, toolSuffix, formats });
  refuseUnknownSections(toolId, capabilities);
  refuseDisagreeingPlugin(toolId, capabilities);
  refuseDisagreeingShippedConfig(toolId, spec.configAssets, capabilities);
  const profile = {
    ...fields,
    buildContracts: contracts,
    kind: "ai",
    toolId: toolId as AiToolId,
    section: sectionReader(capabilities),
    frameworkBuildMode: (): FrameworkBuildMode =>
      capabilities.layout?.mode === "flat" ? "flat" : "marketplace",
    buildContract: contractFor(toolId, contracts, capabilities),
    ...capabilityAnswers(spec, capabilities),
  };
  return profile as AiTool<BuiltSections<S>> & ProfileBrand;
}

export function defineIdeTool<C extends ProfileSections>(
  spec: IdeToolSpec<C>
): IdeToolConfig<C> & ProfileBrand {
  const { toolId, capabilities, ...fields } = spec;
  refuseDirectory(toolId, spec.directory);
  refuseUnknownSections(toolId, capabilities);
  refuseDisagreeingShippedConfig(toolId, spec.configAssets, capabilities);
  const profile = {
    ...fields,
    kind: "ide",
    toolId: toolId as IdeToolId,
    section: sectionReader(capabilities),
    configWrites: () => settingsWrites(capabilities),
    settingsFiles: () => settingsOf(capabilities),
    configAsset: (name: string) => configAssetNamed(spec.configAssets, name),
    configAssets: (): readonly ShippedConfig[] => spec.configAssets ?? [],
    signalDirectoryIn: (projectRoot: string) => signalDirectoryOf(spec.signalDir, projectRoot),
    machineLocalFiles: (): readonly string[] => [],
  };
  return profile as IdeToolConfig<C> & ProfileBrand;
}
