import { parse } from "smol-toml";
import { asPlainObject } from "../../../shared/domain/reading/plain-object.js";

/** The tables a host's TOML config keeps under `key`, none when it keeps none; invalid TOML throws. */
export function tablesUnder(content: string, key: string): Record<string, unknown> {
  return asPlainObject(parse(content)[key]) ?? {};
}
