/** What the readme of a hosted catalog says, every part read from the build and the tool. */
export interface CatalogReadme {
  /** The branch the catalog is served on. */
  readonly channel: string;
  /** The tag of this release. */
  readonly tag: string;
  /** The command that adds the catalog at its branch, then at its tag. */
  readonly add: readonly string[];
  readonly pin: readonly string[];
  /** In the catalog's order. */
  readonly plugins: readonly { readonly name: string; readonly description?: string }[];
  /** The model each agent runs on, for a model variant only. */
  readonly agentModels?: readonly { readonly agents: readonly string[]; readonly model: string }[];
}

/** A shell reads what follows a `#` opening a word as a comment, so such an argument is quoted. */
function shellWord(argument: string): string {
  return argument.includes("#") ? `'${argument}'` : argument;
}

function command(argv: readonly string[]): string {
  return argv.map(shellWord).join(" ");
}

function codeBlock(argv: readonly string[]): readonly string[] {
  return ["```shell", command(argv), "```"];
}

function table(header: readonly string[], rows: readonly (readonly string[])[]): readonly string[] {
  return [header, header.map(() => "---"), ...rows].map((cells) => `| ${cells.join(" | ")} |`);
}

export function catalogReadme(readme: CatalogReadme): string {
  const plugins = readme.plugins.map(({ name, description }) => [`\`${name}\``, description ?? ""]);
  const lines = [
    `# AIDD plugins: \`${readme.channel}\` catalog`,
    "",
    "## Add",
    "",
    ...codeBlock(readme.add),
    "",
    `Pin this release, \`${readme.tag}\`:`,
    "",
    ...codeBlock(readme.pin),
    "",
    "## Plugins",
    "",
    ...table(["Plugin", "What it does"], plugins),
  ];
  if (readme.agentModels !== undefined) {
    const models = readme.agentModels.map(({ agents, model }) => [
      agents.join(", "),
      `\`${model}\``,
    ]);
    lines.push("", "## Models", "", ...table(["Agents", "Model"], models));
  }
  return `${lines.join("\n")}\n`;
}
