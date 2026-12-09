import { InvalidInstallScopeError } from "./shared.error.js";

/** Shared: a tool's plugin CLI takes a scope and must name it without the fetching context. */
export type Scope = "project" | "user";

const VALID_SCOPES: ReadonlySet<unknown> = new Set<Scope>(["project", "user"]);

export function isScope(value: unknown): value is Scope {
  return VALID_SCOPES.has(value);
}

export function parseScope(value: string | undefined): Scope | undefined {
  if (value === undefined) return undefined;
  if (!isScope(value)) {
    throw new InvalidInstallScopeError(value);
  }
  return value;
}

export function getToolSupportedScope(requiresUserScope: boolean): Scope {
  return requiresUserScope ? "user" : "project";
}
