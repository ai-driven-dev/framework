import type { AiToolId } from "../../../../shared/domain/tool.js";
import type {
  HostPluginRegistryEntry,
  HostPluginRegistryReading,
} from "./plugin-registry-reading.js";

/** Whether a host's registry records one ref, and when it could not say, `unanswerable`. */
export type RegistrationAnswer =
  | "registered"
  | "registered-disabled"
  | "not-registered"
  | "unanswerable";

/** What `answeredRegistry` hands over: the refs a registry produced, or why nothing did. */
export type RegistryAnswer = ReturnType<typeof answeredRegistry>;

/** What the registry answers about `ref`. */
export function registrationAnswer(answered: RegistryAnswer, ref: string): RegistrationAnswer {
  if (!("refs" in answered)) return "unanswerable";
  const entry = answered.refs.get(ref);
  if (entry === undefined) return "not-registered";
  return entry.enabled ? "registered" : "registered-disabled";
}

/** One value, so no branch can look up a registry that never opened; the three reasons send a person to different places. */
export function answeredRegistry(
  tool: AiToolId,
  reading: HostPluginRegistryReading | undefined,
  declaresNativeActivation: boolean | undefined
):
  | { readonly refs: ReadonlyMap<string, HostPluginRegistryEntry>; readonly location: string }
  | { readonly answer: "unanswerable"; readonly detail: string } {
  if (reading === undefined) {
    return {
      answer: "unanswerable",
      detail:
        declaresNativeActivation === true
          ? `${tool} keeps a plugin registry, and nothing here has established its shape`
          : `${tool} declares no plugin registry to read`,
    };
  }
  if (reading.refs === undefined) {
    return {
      answer: "unanswerable",
      detail: `${reading.location} could not be read — ${reading.absent ? "ENOENT" : (reading.unreadable ?? "no reason given")}`,
    };
  }
  return { refs: reading.refs, location: reading.location };
}
