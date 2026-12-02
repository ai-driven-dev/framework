"use strict";
// `watch` lists the globs of the files a generator reads or writes: a scoped run runs it only when a given file matches.
module.exports = [require("./catalogs.cjs"), require("./catalog-extras.cjs"), require("./readme.cjs"), require("./aidd-ui-engine.cjs"), require("./host-adapters.cjs")];
