// A tool id is a name only a registered profile can bear: the brand carries no list, and `defineAiTool` and `defineIdeTool` are the only places a written name becomes an id.
declare const aiToolBrand: unique symbol;
declare const ideToolBrand: unique symbol;

export type AiToolId = string & { readonly [aiToolBrand]: true };
export type IdeToolId = string & { readonly [ideToolBrand]: true };
export type ToolId = AiToolId | IdeToolId;
export type ToolCategory = "ai" | "ide";

export type ToolIdResolver = (raw: string) => ToolId | null;
