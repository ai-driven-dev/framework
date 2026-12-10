"use strict";
// Prints the host AI tools installed in the project at the working directory.
const { detectHosts } = require("./lib/detect.cjs");

process.stdout.write(`${JSON.stringify({ hosts: detectHosts(process.cwd()) })}\n`);
