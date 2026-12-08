import { NativePluginCliError } from "../contract/host-registration.error.js";
import type { HostRefusal } from "../domain/native-refusal.js";

export function throwRefusal(refusal: HostRefusal): void {
  if (refusal !== undefined) throw new NativePluginCliError(refusal.detail);
}
