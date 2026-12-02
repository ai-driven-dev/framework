import type { Scope } from "../../../../shared/domain/scope.js";
import type { HostPluginRegistry } from "../../ports/host-plugin-registry.js";

export interface UninstallScopeRequest {
  readonly reader: HostPluginRegistry | undefined;
  readonly ref: string;
  readonly projectRoot: string;
  readonly manifestScope: Scope;
}

/** A registry that answers is trusted outright; otherwise `manifestScope` then the other, since a plugin enabled before this CLI passed a scope sits at claude's implicit user default. */
export async function resolveUninstallScopeOrder(
  request: UninstallScopeRequest
): Promise<readonly Scope[]> {
  const { reader, ref, projectRoot, manifestScope } = request;
  const registryScope = await readRegistryScope(reader, ref, projectRoot);
  if (registryScope !== undefined) return [registryScope];
  const other: Scope = manifestScope === "project" ? "user" : "project";
  return [manifestScope, other];
}

async function readRegistryScope(
  reader: HostPluginRegistry | undefined,
  ref: string,
  projectRoot: string
): Promise<Scope | undefined> {
  if (reader === undefined) return undefined;
  const reading = await reader.read(projectRoot);
  return reading.refs?.get(ref)?.scope;
}
