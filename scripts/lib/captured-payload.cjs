"use strict";
// Real host payloads captured with a scrubbed project path, pointed at a test project.
const fs = require("node:fs");
const path = require("node:path");

const PAYLOADS = path.join(__dirname, "..", "__tests__", "fixtures", "hook-payloads");
const SCRUBBED_PROJECT = "/Users/user/project";

/** The captured samples of one payload file. @param {string} file */
const samplesOf = (file) => JSON.parse(fs.readFileSync(path.join(PAYLOADS, file), "utf8")).samples;

/**
 * `payload` with its scrubbed project path replaced by `root`. The path goes into the JSON text escaped, so a
 * Windows path's backslashes stay valid JSON.
 * @param {unknown} payload @param {string} root
 */
const inProject = (payload, root) => JSON.parse(JSON.stringify(payload).replaceAll(SCRUBBED_PROJECT, JSON.stringify(root).slice(1, -1)));

/** Sample `index` of a captured payload file, pointed at `root`. @param {string} file @param {number} index @param {string} root */
const captured = (file, index, root) => inProject(samplesOf(file)[index].payload, root);

module.exports = { PAYLOADS, samplesOf, inProject, captured };
