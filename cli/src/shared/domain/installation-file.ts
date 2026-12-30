import { FileHash } from "./file-hash.js";
import type { MergeStrategy } from "./merge.js";

export class InstallationFile {
  static hashing(relativePath: string, content: string, mergeStrategy?: MergeStrategy) {
    return new InstallationFile({
      relativePath,
      content,
      hash: FileHash.of(content),
      mergeStrategy,
    });
  }

  /** What a person wrote in it wins unless `at` says otherwise. */
  static placed(
    content: string,
    place: { readonly relativePath?: string },
    at: { readonly outputPath: string; readonly mergeStrategy?: MergeStrategy }
  ) {
    return new InstallationFile({
      relativePath: place.relativePath ?? at.outputPath,
      content,
      hash: FileHash.of(content),
      mergeStrategy: at.mergeStrategy ?? "user-prime",
    });
  }

  readonly relativePath: string;
  readonly content: string;
  readonly hash: FileHash;
  readonly mergeStrategy: MergeStrategy;

  constructor(params: {
    relativePath: string;
    content: string;
    hash: FileHash;
    mergeStrategy?: MergeStrategy;
  }) {
    this.relativePath = params.relativePath;
    this.content = params.content;
    this.hash = params.hash;
    this.mergeStrategy = params.mergeStrategy ?? "none";
  }
}
