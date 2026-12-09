import { whenAbsent } from "../../../../shared/domain/reading/json-file.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";

export class ResolveReferenceRoot {
  constructor(private readonly fs: FileReader) {}

  /** Resolved as `clean` does; `ENOENT` keeps the path, so a deleted project's claim can drop. */
  async execute(projectRoot: string): Promise<string> {
    return whenAbsent(() => this.fs.realpath(projectRoot), projectRoot);
  }
}
