import { whenAbsent } from "../../../../shared/domain/reading/json-file.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";

export class ResolveReferenceRoot {
  constructor(private readonly fs: FileReader) {}

  /** Through every symlink, as `clean` does before deleting a user-scope file, or a reference under a syntactic path would never match. Falls back to the path as given only on `ENOENT`, so `clean` can still drop a reference to a removed project. */
  async execute(projectRoot: string): Promise<string> {
    return whenAbsent(() => this.fs.realpath(projectRoot), projectRoot);
  }
}
