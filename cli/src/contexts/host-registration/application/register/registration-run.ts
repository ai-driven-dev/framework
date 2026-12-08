import type { HintedMessage } from "../../../../shared/domain/describe-error.js";
import type { Scope } from "../../../../shared/domain/scope.js";
import type { ToolId } from "../../../../shared/domain/tool.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import type { Logger } from "../../../../shared/ports/logger.js";
import type { ClaimsView } from "../../contract/claims-view.js";
import type { CatalogIdentityReader } from "../../ports/catalog-identity-reader.js";
import type { HostActions } from "../../ports/host-actions.js";
import type { HostMarketplaceRegistry } from "../../ports/host-marketplace-registry.js";
import type { HostMarketplaceSources } from "../../ports/host-marketplace-sources.js";
import type { HostPluginRegistry } from "../../ports/host-plugin-registry.js";
import type { CatalogProbeTool, NativeHostTool } from "../../ports/host-tool.js";
import type { CheckMarketplaceSource } from "../check-marketplace-source.use-case.js";

/** A marketplace as the host sees it: aidd's own local name and the scope it lives at. */
export interface RegistrationSubject {
  readonly name: string;
  readonly scope: Scope;
}

export interface RegistrationRun {
  readonly toolId: ToolId;
  readonly profile: NativeHostTool & CatalogProbeTool;
  readonly activator: HostActions;
  readonly fs: FileReader;
  readonly catalogs: CatalogReaders;
  readonly hosts: ToolHosts;
  readonly projectRoot: string;
  readonly claims: ClaimsView;
  readonly userCacheRoot: () => string;
  readonly platform: string;
  readonly logger: Logger;
  readonly warnings: (string | HintedMessage)[];
  /** Whether a catalog may be removed to switch to another, asked only where the removal loses
   * plugin data. */
  readonly consentToSwitch: CatalogSwitchConsent;
}

/** Answers whether the switch `question` describes may go on. */
export type CatalogSwitchConsent = (question: string) => Promise<boolean>;

/** Whether a run may switch a host's catalog where that loses plugin data: asked of the person,
 * granted, or, absent, refused. */
export type CatalogSwitchPolicy = "ask" | "yes";

export interface CatalogReaders {
  readonly identities: CatalogIdentityReader;
  readonly checkSource: Pick<CheckMarketplaceSource, "execute">;
}

/** Each registry is absent when nothing is wired for that tool. */
export interface ToolHosts {
  readonly marketplaceRegistry?: HostMarketplaceRegistry;
  readonly pluginRegistry?: HostPluginRegistry;
  readonly sources?: HostMarketplaceSources;
}

/** Every warning goes to the logger and is kept, in order, for the caller's result. */
export function warnRegistration(run: RegistrationRun, message: string | HintedMessage): void {
  run.logger.warn(message);
  run.warnings.push(message);
}

/** A reader handed for a tool whose profile declares none is never consulted. */
export function marketplaceRegistryOf(
  run: Pick<RegistrationRun, "hosts" | "profile">
): HostMarketplaceRegistry | undefined {
  const { profile } = run;
  return profile.nativeActivation()?.keepsMarketplaceRegistry() === true
    ? run.hosts.marketplaceRegistry
    : undefined;
}
