import { CapabilityConfigError } from "../../contract/errors/tools.error.js";

const TOOL_SUFFIX = /^\.[a-z]+\.md$/;

function basenameOf(fileName: string): string {
  return fileName.slice(fileName.lastIndexOf("/") + 1);
}

/** The `.<tool>.md` ending that marks a source file as written for one tool. */
export class ToolSuffix {
  constructor(readonly value: string) {
    if (!TOOL_SUFFIX.test(value)) {
      throw new CapabilityConfigError(`"${value}" is not a tool suffix, expected ".<tool>.md".`);
    }
  }

  strip(fileName: string): string {
    const basename = basenameOf(fileName);
    if (!basename.endsWith(this.value)) return fileName;
    const directory = fileName.slice(0, fileName.length - basename.length);
    return `${directory}${basename.slice(0, -this.value.length)}.md`;
  }

  isForeign(fileName: string): boolean {
    return basenameOf(fileName).endsWith(this.value);
  }
}

/** Where a built file lands: `<directory><subdirectory><name without the tool suffix>`. */
export function installUnder(
  directory: string,
  toolSuffix: string,
  subdirectory: string
): (fileName: string) => string {
  const suffix = new ToolSuffix(toolSuffix);
  return (fileName) => `${directory}${subdirectory}${suffix.strip(fileName)}`;
}
