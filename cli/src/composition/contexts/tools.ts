import { RegisteredToolCatalog } from "../../contexts/tools/application/registered-tool-catalog.js";
import type { ToolCatalog } from "../../contexts/tools/contract/tool-catalog.js";
import { REGISTERED_PROFILES, type RegisteredAiProfile } from "../tool-profiles/index.js";

export type RegisteredCatalog = ToolCatalog<RegisteredAiProfile>;

/** Pure and root-independent: the composition root builds it once. */
export function wireTools(): RegisteredCatalog {
  return new RegisteredToolCatalog<RegisteredAiProfile>(REGISTERED_PROFILES);
}
