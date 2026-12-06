import type { AiToolId, IdeToolId, ToolCategory, ToolId } from "../../../shared/domain/tool.js";
import type { AiToolProfile, IdeToolProfile } from "./tool-profile.js";

/** What a recommendation reads of a project: its stack and whether the framework is there. */
export interface RecommendationContext {
  readonly stack: "typescript" | "python" | "unknown";
  readonly isMonorepo: boolean;
  readonly hasFramework: boolean;
}

/** Three walk orders never to mix; `A` is the assembled AI profile, wider than the content one. */
export interface ToolCatalog<A extends AiToolProfile = AiToolProfile> {
  /** The profile of a registered id; an unregistered one is refused. */
  profile(id: string): A | IdeToolProfile;
  /** The AI profile of a registered id; an unregistered id or an editor is refused. */
  aiProfile(id: AiToolId): A;
  /** The IDE profile of a registered id; an unregistered id or an AI tool is refused. */
  ideProfile(id: IdeToolId): IdeToolProfile;
  /** The AI profile of a registered id, or null for an editor; an unregistered id is refused. */
  aiProfileIfAny(id: ToolId): A | null;
  /** The registered id a text names, or null when no registered tool answers to it. */
  toolId(raw: string): ToolId | null;
  /** The registered AI id a text names, or null for an editor or an unregistered name. */
  aiToolId(raw: string): AiToolId | null;
  /** Whether the id is a registered AI tool: false for an editor and for an unregistered id. */
  isAiTool(id: ToolId): id is AiToolId;
  isAiTool(raw: string): boolean;
  /** Whether the id is a registered editor: false for an AI tool and for an unregistered id. */
  isIdeTool(id: ToolId): id is IdeToolId;
  isIdeTool(raw: string): boolean;
  /** Registration order, native-plugin tools first: the order a help text names the tools. */
  inHelpOrder(category: "ai"): readonly AiToolId[];
  inHelpOrder(category: ToolCategory): readonly ToolId[];
  /** The order messages and manifest flows have always used, neither help nor id order. */
  idsInCanonicalOrder(category: "ai"): readonly AiToolId[];
  idsInCanonicalOrder(category: "ide"): readonly IdeToolId[];
  idsInCanonicalOrder(category?: ToolCategory): readonly ToolId[];
  /** Every id sorted: the order the setup and doctor flows walk the tools. */
  sortedIds(): readonly ToolId[];
  agentProviders(): readonly string[];
  /** The tiers a model is chosen for, lightest first. */
  agentTiers(): readonly string[];
  /** None for a project that already holds the framework. */
  recommended(category: "ai", project?: RecommendationContext): readonly AiToolId[];
  recommended(category: "ide", project?: RecommendationContext): readonly IdeToolId[];
}

export type CatalogAnswering<X> = ToolCatalog<AiToolProfile & X>;
