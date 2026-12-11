import type { ArtifactContract, SupportedArtifact } from "./build-contract.js";
import type { LinkSyntax } from "./link-syntax.js";

export interface CommandMarkdown {
  readonly namePrefix: string;
  /** The tool names a command by its file, so a `name` in the file would only contradict it. */
  readonly unnamed?: true;
  readonly linkSyntax: LinkSyntax;
}

export type CommandsArtifact = SupportedArtifact & { readonly commandMarkdown: CommandMarkdown };

/** Absent, the build leaves them out and says so. */
export type CommandsSlot = {
  readonly commands?: Exclude<ArtifactContract, { supported: true }> | CommandsArtifact;
};
