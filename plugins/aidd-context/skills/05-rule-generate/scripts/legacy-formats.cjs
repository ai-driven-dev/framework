"use strict";
// Formats of earlier releases: a copy or an index block signed with a sha256 the writer can check.
const { createHash } = require("node:crypto");

const LEGACY_COPY_TRAILER = /\n<!-- aidd_rule_output:path=(\S+) sha256=([a-f0-9]{64}) -->\n$/;

const sha256 = (text) => createHash("sha256").update(text).digest("hex");

// A legacy copy ended with a sha256 trailer; only a valid one proves the writer produced it.
function isLegacySigned(text, relativePath) {
  const trailer = LEGACY_COPY_TRAILER.exec(text);
  return Boolean(trailer) && trailer[1] === relativePath && sha256(text.slice(0, trailer.index)) === trailer[2];
}

module.exports = { sha256, isLegacySigned };
