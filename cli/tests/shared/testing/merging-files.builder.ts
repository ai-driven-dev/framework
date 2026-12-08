import { ConfigFileMergerAdapter } from "../../../src/contexts/installation/infrastructure/config-file-merger-adapter.js";
import type { FileReader } from "../../../src/shared/ports/file-reader.js";
import type { FileWriter } from "../../../src/shared/ports/file-writer.js";
import { CapturingLogger } from "./capturing-logger.fake.js";
import { KEEPING_COMMENTS } from "./keeping-comments.builder.js";

/** `fs` with the config file merge on top, over the same files; `warnings` collects what it tells the person. */
export function mergingFiles(fs: FileReader & FileWriter, warnings = new CapturingLogger()) {
  return new ConfigFileMergerAdapter(fs, KEEPING_COMMENTS, warnings);
}
