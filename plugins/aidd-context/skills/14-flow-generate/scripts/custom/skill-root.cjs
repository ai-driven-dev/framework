"use strict";
// A host loads a skill only from under its skills folder, so a flow placed elsewhere never runs.
const path = require("node:path");

module.exports = (ctx) => (path.dirname(ctx.root).split(path.sep).includes("skills") ? [] : [{ line: 1, fix: "move the flow under a host skills folder, such as .agents/skills/<name>/" }]);
