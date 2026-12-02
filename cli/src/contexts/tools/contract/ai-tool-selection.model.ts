import type { AiToolId } from "../../../shared/domain/tool.js";
import { UnknownAiToolIdError } from "./errors/tools.error.js";
import type { ToolCatalog } from "./tool-catalog.js";

/** A name no AI tool answers to is refused; `--tool` left out or `all` means every one. */
export function aiToolSelectionOf(
  tool: string | undefined,
  catalog: ToolCatalog
): AiToolId[] | "all" {
  if (tool === undefined || tool === "all") return "all";
  const id = catalog.aiToolId(tool);
  if (id === null) throw new UnknownAiToolIdError(tool, catalog.idsInCanonicalOrder("ai"));
  return [id];
}
