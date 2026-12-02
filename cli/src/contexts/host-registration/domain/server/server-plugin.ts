import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";

import type { NativeRefusal } from "../native-refusal.js";

/** A refusal is returned, never thrown, so one plugin the host will not take does not stop the others. */
export type ServerInstallation =
  | { readonly plugin: ServerPlugin }
  | { readonly refusal: NativeRefusal };

export interface ServerPlugin {
  readonly id: string;
  readonly originalSource: string;
  readonly healthy: boolean;
}

/** Limit: a plugin without an id or a source is read as one with empty ones; the server has never been seen to answer such. */
export function serverPluginOf(data: unknown): ServerPlugin {
  const plugin = asPlainObject(data) ?? {};
  return {
    id: typeof plugin.id === "string" ? plugin.id : "",
    originalSource: typeof plugin.originalSource === "string" ? plugin.originalSource : "",
    healthy: plugin.state === "ok" && plugin.hasErrors !== true,
  };
}
