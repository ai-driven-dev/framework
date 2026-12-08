import { rewritePluginRootToken } from "../../../../shared/domain/materialization/plugin-root-path-rewrite.js";

export function withRootToken(content: string, token: string | undefined): string {
  return token ? rewritePluginRootToken(content, token) : content;
}
