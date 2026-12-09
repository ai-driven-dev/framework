// A tool id is a name only a registered profile bears: `defineAiTool` and `defineIdeTool` mint it.
declare const aiToolBrand: unique symbol;
declare const ideToolBrand: unique symbol;

export type AiToolId = string & { readonly [aiToolBrand]: true };
export type IdeToolId = string & { readonly [ideToolBrand]: true };
export type ToolId = AiToolId | IdeToolId;
export type ToolCategory = "ai" | "ide";

export type ToolIdResolver = (raw: string) => ToolId | null;
