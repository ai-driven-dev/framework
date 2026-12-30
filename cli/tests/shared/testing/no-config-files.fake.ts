import type { FileMerger } from "../../../src/contexts/installation/ports/file-merger.js";

const unexpected = (): never => {
  throw new Error("this test holds no merged config file");
};

/** The merge half of a hand-written reader whose test tracks no merged config file. */
export const NO_CONFIG_FILES: FileMerger = {
  mergeConfigFile: unexpected,
  readConfigFile: unexpected,
  inspectConfigFile: unexpected,
  writeConfigFile: unexpected,
  writeConfigText: unexpected,
};
