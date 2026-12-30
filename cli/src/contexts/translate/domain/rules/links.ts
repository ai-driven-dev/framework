import {
  applyLinkSyntax,
  type LinkSyntax,
  REFERENCE_CHARS,
} from "../../../../shared/domain/materialization/link-syntax.js";
import {
  escapeRegExp,
  SOURCE_PLUGIN_ROOT_TOKEN,
} from "../../../../shared/domain/materialization/plugin-root-path-rewrite.js";

const RELATIVE_CURRENT_RE = new RegExp(`@\\.\\/(${REFERENCE_CHARS})`, "g");
const RELATIVE_PARENT_RE = new RegExp(`@\\.\\.\\/(${REFERENCE_CHARS})`, "g");

// Only with a leading `@`: a bare ${CLAUDE_PLUGIN_ROOT} is left alone.
const CLAUDE_ROOT_RE = new RegExp(
  `@${escapeRegExp(SOURCE_PLUGIN_ROOT_TOKEN)}\\/(${REFERENCE_CHARS})`,
  "g"
);

export interface RewriteRelativeLinksOptions {
  readonly currentFilePluginRelative: string;
  readonly resolveTargetPath?: (pluginRelPath: string) => string;
}

export type LinkForm =
  | { readonly kind: "tool"; readonly syntax: LinkSyntax }
  | { readonly kind: "chain"; readonly forms: readonly LinkForm[] }
  | ({ readonly kind: "relative" } & RewriteRelativeLinksOptions);

/** The tool's own reading of a link, for the layouts that install into its directory. */
export function toolLinks(tool: { readonly linkSyntax: LinkSyntax }): LinkForm {
  return { kind: "tool", syntax: tool.linkSyntax };
}

/** Markdown links relative to where the file is written: how every layout reads a skill. */
export function relativeLinks(
  currentFilePluginRelative: string,
  resolveTargetPath?: (pluginRelPath: string) => string
): LinkForm {
  return { kind: "relative", currentFilePluginRelative, resolveTargetPath };
}

/** The forms a document is read through, in order; none when it has none. */
export function chainLinks(...forms: readonly (LinkForm | undefined)[]): LinkForm | undefined {
  const present = forms.filter((form): form is LinkForm => form !== undefined);
  return present.length === 0 ? undefined : { kind: "chain", forms: present };
}

export function rewriteLinks(content: string, form: LinkForm): string {
  if (form.kind === "tool") return applyLinkSyntax(content, form.syntax);
  if (form.kind === "chain") return form.forms.reduce(rewriteLinks, content);
  return rewriteRelativeLinks(content, form);
}

/** `@{{TOOLS}}/...` is left alone (a caller must halt on it); one-way, the shorthand is lost. */
function rewriteRelativeLinks(content: string, options: RewriteRelativeLinksOptions): string {
  const afterParent = content.replace(RELATIVE_PARENT_RE, "[$1](../$1)");
  const afterCurrent = afterParent.replace(RELATIVE_CURRENT_RE, "[$1](./$1)");
  return afterCurrent.replace(CLAUDE_ROOT_RE, (_match, rel: string) =>
    rewriteClaudeRootRef(rel, options.currentFilePluginRelative, options.resolveTargetPath)
  );
}

function rewriteClaudeRootRef(
  targetPluginRel: string,
  currentFilePluginRelative: string,
  resolveTargetPath?: (pluginRelPath: string) => string
): string {
  const resolved = resolveTargetPath ? resolveTargetPath(targetPluginRel) : targetPluginRel;
  const targetSegments = slashSegments(resolved);
  const fromSegments = slashSegments(currentFilePluginRelative).slice(0, -1);
  let shared = 0;
  while (shared < fromSegments.length && fromSegments[shared] === targetSegments[shared]) shared++;
  const linkPath = [
    ...fromSegments.slice(shared).map(() => ".."),
    ...targetSegments.slice(shared),
  ].join("/");
  const label = slashSegments(targetPluginRel).pop() ?? "";
  return `[${label}](${linkPath.startsWith(".") ? linkPath : `./${linkPath}`})`;
}

/** Plugin-relative paths are posix, so links are slash arithmetic; `..` is not resolved. */
/** Paths are relative, never rooted, and never climb above the plugin root. */
function slashSegments(path: string): string[] {
  return path.split("/").filter((segment) => segment !== "" && segment !== ".");
}
