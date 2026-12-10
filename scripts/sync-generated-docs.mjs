#!/usr/bin/env node
// Reads the CLI's tool-support record, so it stays outside check/run.cjs (no CLI there).

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { load } from "js-yaml";

const rootFlag = process.argv.indexOf("--root");
const ROOT =
  rootFlag === -1 ? fileURLToPath(new URL("..", import.meta.url)) : `${process.argv[rootFlag + 1]}/`;
const COMPATIBILITY = `${ROOT}docs/COMPATIBILITY.md`;
const README = `${ROOT}README.md`;
const WORKFLOW = `${ROOT}.github/workflows/cli-ci.yml`;
const HOST_FIXTURES = `${ROOT}cli/tests/fixtures/hosts`;
const SUPPORT_RECORD = `${ROOT}cli/tests/golden/snapshots/tool-support/surface.json`;

const SURFACES = [
  ["skills", "Skills"],
  ["agents", "Agents"],
  ["mcp", "MCP"],
  ["hooks", "Hooks"],
  ["rules", "Rules"],
  ["commands", "Commands"],
];

function between(name) {
  return new RegExp(`(<!--${name}:start-->)[\\s\\S]*?(<!--${name}:end-->)`);
}

function replaceBlock(text, name, body) {
  const pattern = between(name);
  if (!pattern.test(text)) throw new Error(`markers <!--${name}:start--> and <!--${name}:end--> not found`);
  return text.replace(pattern, `$1\n\n${body}\n\n$2`);
}

function table(header, rows) {
  const line = (cells) => `| ${cells.join(" | ")} |`;
  return [line(header), line(header.map(() => "---")), ...rows.map(line)].join("\n");
}

/** A tool that loads the plugin tree `aidd` writes into a project has a native install. */
function marketplaceCell(tool, { mark, withPath }) {
  if (tool.pluginTree === null) return mark(tool.builds.marketplace);
  return withPath ? `Plugin directory \`${tool.pluginTree}\`` : "Plugin directory";
}

/** The version of a host's newest recorded fixture, for a host the weekly host-contract job replays. Versions sort by their numeric parts, as `newestRecording` does. */
function verifiedVersions() {
  const workflow = load(readFileSync(WORKFLOW, "utf8"));
  const replayed = workflow.jobs["host-contract"].strategy.matrix.include.map(({ host }) => host);
  const fixtures = readdirSync(HOST_FIXTURES);
  return new Map(
    replayed.flatMap((host) => {
      const newest = fixtures
        .filter((name) => name.startsWith(`${host}-`))
        .map((name) => name.slice(host.length + 1))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .at(-1);
      return newest === undefined ? [] : [[host, newest]];
    })
  );
}

/** One row per tool: how it installs, then what each surface becomes; no unused columns. */
function supportTables() {
  const record = JSON.parse(readFileSync(SUPPORT_RECORD, "utf8"));
  const icon = (support) => (support === "no" ? "❌" : support === "bridge" ? "Some events" : "✅");
  const verified = verifiedVersions();
  const methodLabel = { marketplace: "Marketplace", flat: "Flat files" };

  const carried = SURFACES.filter(([key]) =>
    record.some((tool) => Object.values(tool.builds).some((build) => build[key] !== "no"))
  );

  const cell = (tool, key) => {
    const layouts = Object.entries(tool.builds);
    const values = new Set(layouts.map(([, build]) => build[key]));
    if (values.size === 1) return icon([...values][0]);
    const carriers = layouts.filter(([, build]) => build[key] !== "no").map(([method]) => methodLabel[method]);
    return `${carriers.join(" and ")} only`;
  };

  return table(
    ["Tool", "Directory", "Marketplace", "Hosted catalog", "Flat files", ...carried.map(([, label]) => label), "Install verified on"],
    record.map((tool) => [
      tool.name,
      `\`${tool.directory}\``,
      marketplaceCell(tool, { mark: (present) => (present ? "✅" : "❌"), withPath: true }),
      tool.hostedCatalog ? "✅" : "❌",
      tool.builds.flat ? "✅" : "❌",
      ...carried.map(([key]) => cell(tool, key)),
      verified.get(tool.id) ?? "unverified",
    ])
  );
}

/** GitHub ignores a table's width but honors header cells': the numbers are proportions. */
function wideTable(header, rows, widths) {
  const cell = (tag, width) => (text, index) =>
    `<${tag}${width ? ` width="${width[index]}"` : ""}${index > 0 ? ' align="center"' : ""}>${text}</${tag}>`;
  const line = (cells, tag, width) => `<tr>${cells.map(cell(tag, width)).join("")}</tr>`;
  return [
    "<table>",
    `<thead>${line(header, "th", widths)}</thead>`,
    `<tbody>${rows.map((cells) => line(cells, "td")).join("\n")}</tbody>`,
    "</table>",
  ].join("\n");
}

function toolsTable() {
  const record = JSON.parse(readFileSync(SUPPORT_RECORD, "utf8"));
  const mark = (present) => (present ? "✅" : "—");
  return wideTable(
    ["Tool", "CLI", "Plugin marketplace", "Flat files"],
    record.map((tool) => [
      `<b>${tool.name}</b>`,
      "✅",
      marketplaceCell(tool, { mark, withPath: false }),
      mark(tool.builds.flat),
    ]),
    [800, 400, 400, 400]
  );
}

/** The install-method columns a tool leaves empty. A tool with no marketplace has no catalog to host, so one row explains both. */
function missingInstallColumns(tool) {
  const hasMarketplace = tool.pluginTree !== null || tool.builds.marketplace !== undefined;
  if (!hasMarketplace) return ["marketplace"];
  return tool.hostedCatalog ? [] : ["catalog"];
}

/** A surface or install method a tool does not carry is written down, with its reason. */
function unexplainedLimits() {
  const record = JSON.parse(readFileSync(SUPPORT_RECORD, "utf8"));
  const compatibility = readFileSync(COMPATIBILITY, "utf8");
  return record.flatMap((tool) =>
    [
      ...SURFACES.map(([key]) => key).filter((key) => Object.values(tool.builds).some((build) => build[key] === "no")),
      ...missingInstallColumns(tool),
    ]
      .filter((key) => !compatibility.includes(`<!--limit:${tool.id}:${key}-->`))
      .map(
        (key) =>
          `${tool.name}: no Limits row for ${key}. Add one to docs/COMPATIBILITY.md carrying <!--limit:${tool.id}:${key}-->`
      )
  );
}

const targets = [
  [README, "tools", toolsTable],
  [COMPATIBILITY, "support", supportTables],
];

const check = process.argv.includes("--check");
let drifted = false;
for (const [file, name, render] of targets) {
  const before = readFileSync(file, "utf8");
  const after = replaceBlock(before, name, render());
  if (after === before) continue;
  drifted = true;
  if (!check) {
    writeFileSync(file, after);
    console.log(`synced ${file.replace(ROOT, "")} (${name})`);
  }
}

if (drifted && check) {
  console.error("A generated table is stale. Run: node scripts/sync-generated-docs.mjs");
  process.exit(1);
}

const unexplained = unexplainedLimits();
if (unexplained.length > 0) {
  console.error(unexplained.join("\n"));
  process.exit(1);
}
