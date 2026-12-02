import type { HintedMessage } from "../../../shared/domain/describe-error.js";
import type { Scope } from "../../../shared/domain/scope.js";

/** A single predicate, so a fourth site cannot drift onto a different spelling and skip the check. The distribution owns the name. */
export function frameworkSourceIsShared(
  name: string,
  scope: Scope,
  frameworkMarketplaceName: string
): boolean {
  return name === frameworkMarketplaceName && scope === "user";
}

/** Applied before driving a host's CLI to uninstall, never after. The caller builds `ref` from the host's own name for the source, never the project's alias, which a host never learns. */
export function refAnotherProjectStillNeeds(input: {
  enablementIsMachineGlobal: boolean;
  otherProjects: readonly string[];
}): boolean {
  const { enablementIsMachineGlobal, otherProjects } = input;
  if (!enablementIsMachineGlobal) return false;
  return otherProjects.length > 0;
}

/** `clean` and `plugin remove` differ only in how they resolve the inputs, never in the sentence. */
export function describeGuardedPluginRefMessage(input: {
  binary: string;
  ref: string;
  otherProjects: readonly string[];
}): HintedMessage {
  const { binary, ref, otherProjects } = input;
  const plural = otherProjects.length === 1 ? "project" : "projects";
  const verb = otherProjects.length === 1 ? "references" : "reference";
  return {
    text:
      `${binary}: '${ref}' left enabled — ${binary} enables a plugin machine-wide, and ` +
      `${otherProjects.length} other ${plural} still ${verb} the shared source: ` +
      `${otherProjects.join(", ")} — which is why it stays`,
    hint: "full-removal",
  };
}
