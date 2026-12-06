"use strict";
// A host loads a skill only from a folder directly under its skills root, so a flow placed anywhere else never runs.
const path = require("node:path");

module.exports = (ctx) => (path.basename(path.dirname(ctx.root)) === "skills" ? [] : [{ line: 1, fix: "move the flow directly under a host skills folder, such as .agents/skills/<name>/" }]);
