export const PLUGIN_HOOKS_DIR = "hooks";
const MARKDOWN_EXTENSION = ".md";

export function parentDirOf(path: string): string {
  return path.split("/").slice(0, -1).join("/");
}

// A hook script requires its siblings, so the tree below hooks/ must survive translation intact.
export function pathBelowHooks(path: string): string {
  return path.slice(PLUGIN_HOOKS_DIR.length + 1);
}

/** The extension is the whole test: a plugin's components are markdown by definition. */
export function isProse(relativePath: string): boolean {
  return relativePath.endsWith(MARKDOWN_EXTENSION);
}

export function isComponentFile(relativePath: string): boolean {
  const top = relativePath.split("/")[0];
  return top === "agents" || top === "commands" || top === "rules" || top === "skills";
}
