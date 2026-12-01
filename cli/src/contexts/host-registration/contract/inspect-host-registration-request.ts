import type { Scope } from "../../../shared/domain/scope.js";
import type { AiToolId, ToolId } from "../../../shared/domain/tool.js";

/** A plugin the host is expected to carry, and the ref to look it up by: `ref` is absent exactly
 * when nothing can build one. */
export interface ExpectedHostPlugin {
  readonly plugin: string;
  readonly ref?: string;
}

/** A marketplace the project registers, with where this run's build of it lives. A marketplace
 * with no build, never built or gone since, is left out by the caller: nothing to compare. */
export interface InspectedMarketplace {
  readonly name: string;
  readonly builtDir: string;
}

export interface InspectedHost {
  readonly tool: AiToolId;
  readonly expectedPlugins: readonly ExpectedHostPlugin[];
  readonly marketplaces: readonly InspectedMarketplace[];
}

export interface InspectHostRegistrationRequest {
  readonly projectRoot: string;
  readonly userCacheRoot: string;
  /** The scope whose installed plugins are asked about. */
  readonly scope: Scope;
  readonly hosts: readonly InspectedHost[];
}

/** A tool the caller would have inspected: an editor among them, which no registry answers for. */
export interface HostCandidate extends Omit<InspectedHost, "tool"> {
  readonly tool: ToolId;
}

export interface InspectCandidateHostsRequest
  extends Omit<InspectHostRegistrationRequest, "hosts"> {
  readonly hosts: readonly HostCandidate[];
}
