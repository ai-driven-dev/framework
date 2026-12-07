import { ConfigFileMergerAdapter } from "../../../src/contexts/installation/infrastructure/config-file-merger-adapter.js";
import { FileAdapter } from "../../../src/shared/infrastructure/file-adapter.js";
import { CapturingLogger } from "./capturing-logger.fake.js";
import { KEEPING_COMMENTS } from "./keeping-comments.builder.js";

/** Files on disk as the composition root hands them out: config files keep the person's part. */
export function projectFiles(files: FileAdapter = new FileAdapter()): ConfigFileMergerAdapter {
  return new ConfigFileMergerAdapter(files, KEEPING_COMMENTS, new CapturingLogger());
}
