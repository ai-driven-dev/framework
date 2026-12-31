"use strict";
// `watch` lists the globs a generator reads or writes: a scoped run needs a matching file.

// Each is { name, watch, run({ root, write }) }: run returns stale paths, rewritten under write.
module.exports = [require("./catalogs.cjs"), require("./catalog-extras.cjs"), require("./readme.cjs"), require("./flow-guides.cjs"), require("./aidd-ui-engine.cjs"), require("./host-adapters.cjs"), require("./writer-kit.cjs")];
