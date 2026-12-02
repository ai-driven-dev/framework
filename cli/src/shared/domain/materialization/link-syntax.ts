/** The one spelling every reader of a reference shares: it ends at a space, a quote, a backtick, a comma or a closing bracket. */
export const REFERENCE_CHARS = "[^\\s`'\">,]+";

export interface LinkRule {
  readonly from: RegExp;
  readonly to: string | ((match: string, ...groups: string[]) => string);
}

/** The rules apply in order. */
export type LinkSyntax = readonly LinkRule[];

export function applyLinkSyntax(content: string, syntax: LinkSyntax): string {
  return syntax.reduce(
    (text, { from, to }) =>
      typeof to === "string" ? text.replace(from, to) : text.replace(from, to),
    content
  );
}
