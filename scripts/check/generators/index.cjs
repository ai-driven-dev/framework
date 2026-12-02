"use strict";
// `watch` lists the globs a generator reads or writes: a scoped run needs a matching file.
module.exports = [require("./catalogs.cjs"), require("./catalog-extras.cjs"), require("./readme.cjs"), require("./aidd-ui-engine.cjs"), require("./host-adapters.cjs")];
