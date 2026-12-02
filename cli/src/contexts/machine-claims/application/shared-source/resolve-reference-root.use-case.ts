import { whenAbsent } from "../../../../shared/domain/reading/json-file.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";

export class ResolveReferenceRoot {
  constructor(private readonly fs: FileReader) {}

  /** Through every symlink, as `clean` does; falls back to the given path only on `ENOENT`. */
  async execute(projectRoot: string): Promise<string> {
    return whenAbsent(() => this.fs.realpath(projectRoot), projectRoot);
  }
}
