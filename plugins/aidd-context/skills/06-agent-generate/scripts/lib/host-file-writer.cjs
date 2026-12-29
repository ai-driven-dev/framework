"use strict";
// Source: scripts/writer-kit/host-file-writer.cjs. Each skills/*/scripts/lib/host-file-writer.cjs is a copy: edit the source, then run node scripts/check/run.cjs --fix.
// A writer that renders one request as one file per selected host: the agent and command writers.
const { parseOptions, requireOptions } = require("./cli.cjs");
const { realProject, readJsonInput } = require("./project-files.cjs");
const { selectTools } = require("./request-fields.cjs");
const { planHostFiles, applyChanges } = require("./file-changes.cjs");
const { refuseBrokenContract } = require("./contract-check.cjs");

const OPTIONS = { flags: ["--plan", "--force"], values: ["--project", "--tools", "--input"] };

/**
 * The `main` of such a writer. `hosts` maps each host to its `path(name)`; `validate(request, tools)` refuses a bad
 * request; `render(tool, request)` gives a host's file; `droppedFields(tool, request)` lists what that host loses.
 * `hint` follows the refusal of an unknown tool. `contract` is `{ engine, file }`: the Claude Code file, the canonical one,
 * is checked against it whatever hosts are selected.
 */
function hostFileWriter({ hosts, hint, contract, validate, render, droppedFields }) {
  return function main(argv) {
    const options = parseOptions(argv, OPTIONS);
    requireOptions(options, OPTIONS.values);
    const project = realProject(options["--project"]);
    const tools = selectTools(options["--tools"].split(","), Object.keys(hosts), hint);
    const request = readJsonInput(options["--input"]);
    validate(request, tools);
    refuseBrokenContract(contract.engine, contract.file, hosts.claude.path(request.name), render("claude", request));
    const plan = planHostFiles(project, tools, { pathOf: (tool) => hosts[tool].path(request.name), render: (tool) => render(tool, request) });
    if (!options["--plan"]) applyChanges(project, plan, options["--force"]);
    return {
      files: plan.map((file) => ({ path: file.path, operation: file.operation })),
      dropped: plan.flatMap((file) => droppedFields(file.tool, request)),
    };
  };
}

module.exports = { hostFileWriter };
