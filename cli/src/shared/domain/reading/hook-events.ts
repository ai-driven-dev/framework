import { asPlainObject } from "./plain-object.js";

export function hookEventsOf(json: string): Readonly<Record<string, unknown>> {
  return asPlainObject(asPlainObject(JSON.parse(json))?.hooks) ?? {};
}
