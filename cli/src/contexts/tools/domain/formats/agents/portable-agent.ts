import { InvalidAgentFrontmatterError } from "../../../contract/errors/tools.error.js";
import { bracketedToolList } from "./agent-format.js";

/** Rebuilt, never copied: a host drops an agent with an unknown `model` or bare `tools`. */
export function portableAgentFrontmatter(
  source: Record<string, unknown>,
  name: string
): { name: string; description: string; model: "inherit"; tools?: string[] } {
  const description = typeof source.description === "string" ? source.description.trim() : "";
  if (description === "") throw new InvalidAgentFrontmatterError(name, "description is empty");
  const tools = toolList(bracketedToolList(source.tools));
  return {
    name,
    description,
    model: "inherit",
    ...(tools === null ? {} : { tools }),
  };
}

function toolList(tools: unknown): string[] | null {
  if (Array.isArray(tools)) return tools.map(String);
  if (typeof tools !== "string") return null;
  const list = tools
    .split(",")
    .map((tool) => tool.trim())
    .filter((tool) => tool !== "");
  return list.length > 0 ? list : null;
}
