import type { AiToolId } from "../../../../shared/domain/tool.js";
import type { FrameworkBuildMode } from "../../../tools/contract/tool-profile.js";

/** One framework build, as the cache runs it. Its result is not read. */
export interface FrameworkBuild {
  execute(options: {
    readonly sourceDir: string;
    readonly outDir: string;
    readonly target: AiToolId;
    readonly mode?: FrameworkBuildMode;
  }): Promise<unknown>;
}

/** The framework builds of every target, and what one target's build differs by. */
export interface FrameworkBuilds {
  /** A changed variant makes a cached tree stale. */
  variant(target: AiToolId): Promise<string | undefined>;
  /** The model ids a person chose for the target's tiers; a change makes a cached tree stale. */
  overrides(target: AiToolId): Promise<Readonly<Record<string, string>> | undefined>;
  /** `undefined` when the target/mode pair has no build. */
  buildFor(request: {
    target: AiToolId;
    mode: FrameworkBuildMode;
    outDir: string;
    variant?: string;
    overrides?: Readonly<Record<string, string>>;
  }): FrameworkBuild | undefined;
}

/** What a cached tree is keyed on beside the release: the provider and each tier's chosen model, in tier order. */
export function buildVariantKey(
  variant: string,
  overrides: Readonly<Record<string, string>> | undefined
): string {
  const chosen = Object.entries(overrides ?? {}).sort(([a], [b]) => a.localeCompare(b));
  return chosen.length === 0
    ? variant
    : `${variant}+${chosen.map(([tier, id]) => `${tier}=${id}`).join(",")}`;
}
