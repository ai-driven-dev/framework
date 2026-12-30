import {
  type FlatArtifactLayout,
  flatSectionPath,
} from "../../../../shared/domain/materialization/flat-paths.js";

function buildCommandName(fm: Record<string, unknown>, relativeFileName: string): string {
  const phase = relativeFileName.match(/^(\d+)/)?.[1];
  const baseName = String(fm.name ?? "");
  return phase ? `aidd:${phase}:${baseName}` : baseName;
}

export function convertCommandFrontmatter(
  fm: Record<string, unknown>,
  relativeFileName: string
): Record<string, unknown> {
  const name = buildCommandName(fm, relativeFileName);
  const result: Record<string, unknown> = { name, description: fm.description };
  if (fm["argument-hint"] !== undefined) result["argument-hint"] = fm["argument-hint"];
  return result;
}

export function convertCommandFrontmatterNoHint(
  fm: Record<string, unknown>,
  relativeFileName: string
): Record<string, unknown> {
  const name = buildCommandName(fm, relativeFileName);
  return { name, description: fm.description };
}

export function buildAiddCommandFilePath(dir: string, fileName: string): string {
  const slashIdx = fileName.indexOf("/");
  if (slashIdx !== -1) {
    const phase = fileName.match(/^(\d+)/)?.[1];
    if (phase) {
      return `${dir}commands/aidd/${phase}/${fileName.slice(slashIdx + 1)}`;
    }
  }
  const baseName = fileName.slice(fileName.lastIndexOf("/") + 1);
  return `${dir}commands/aidd/${baseName}`;
}

/** The directory of one phase's commands. */
export function phasedCommandsDir(dir: string, phase: string): string {
  return `${dir}commands/aidd/${phase}/`;
}

/** Where a command lands under the phase its directory is numbered with; none when unnumbered. */
export function phasedCommandPath(dir: string, fileName: string): string | undefined {
  const phased = fileName.match(/^(\d+)[^/]*\/(.*)/);
  return phased ? `${phasedCommandsDir(dir, phased[1])}${phased[2]}` : undefined;
}

/** Where a command lands under `dir`: in its phase's folder when numbered, flat otherwise. */
export function aiddCommandsUnder(dir: string): (fileName: string) => string {
  return (fileName) => buildAiddCommandFilePath(dir, fileName);
}

/** A numbered command goes in its phase folder under `dir`; an unnumbered one where set. */
export function phasedCommandsUnder(
  dir: string,
  unnumbered: (fileName: string) => string
): (fileName: string) => string {
  return (fileName) => phasedCommandPath(dir, fileName) ?? unnumbered(fileName);
}

/** A link to a numbered command folder, rewritten to that phase's folder under `dir`. */
export function phasedCommandsLink(dir: string): (match: string, ...groups: string[]) => string {
  return (_match, at = "", phase = "") => `${at}${phasedCommandsDir(dir, phase)}`;
}

/** A command where the tool's own layout places it, as a build does for the plugin of that name. */
export function layoutCommandsUnder(
  layout: FlatArtifactLayout,
  plugin: string
): (fileName: string) => string {
  return (name) => flatSectionPath(layout, "commands", { plugin, name });
}
