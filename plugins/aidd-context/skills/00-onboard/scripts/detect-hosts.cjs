"use strict";
// Prints the host AI tools installed in the project at the working directory, and those not wired to its memory.
const { hostsReport } = require("./lib/detect.cjs");

process.stdout.write(`${JSON.stringify(hostsReport(process.cwd()))}\n`);
