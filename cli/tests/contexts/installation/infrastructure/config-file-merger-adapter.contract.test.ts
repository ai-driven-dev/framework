import { mkdtemp, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ConfigFileMergerAdapter } from "../../../../src/contexts/installation/infrastructure/config-file-merger-adapter.js";
import { FileAdapter } from "../../../../src/shared/infrastructure/file-adapter.js";
import { CapturingLogger } from "../../../shared/testing/capturing-logger.fake.js";
import { KEEPING_COMMENTS } from "../../../shared/testing/keeping-comments.builder.js";
import { removeTree } from "../../../shared/testing/remove-tree.builder.js";
import { describeFileMergerContract } from "../testing/file-merger.contract.js";

describeFileMergerContract("by ConfigFileMergerAdapter on disk", async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "aidd-file-merger-")));
  const logger = new CapturingLogger();
  return {
    warnings: logger.warnMessages,
    merger: new ConfigFileMergerAdapter(new FileAdapter(), KEEPING_COMMENTS, logger),
    settingsPath: join(root, "settings.json"),
    tomlPath: join(root, "config.toml"),
    dispose: () => removeTree(root),
  };
});
