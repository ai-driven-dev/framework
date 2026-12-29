"use strict";
// The OpenCode plugin that loads each scoped rule into a session once it reads or edits a file the rule covers.
// OpenCode loads every copy its `instructions` glob names, so a scoped copy sits outside it and only this plugin reads it.
const { planChange } = require("./rule-project.cjs");

const LOADER = ".opencode/plugin/aidd-scoped-rules.js";
const MARK = "// aidd-context 05-rule-generate: loads each scoped rule once a session reads or edits a file it covers.";

// A rule's glob, relative to the project root, as the anchored source the plugin tests a path against.
function globSource(glob) {
  let source = "";
  for (let i = 0; i < glob.length; i += 1) {
    const char = glob[i];
    if (glob.startsWith("**/", i)) {
      source += "(?:.*/)?";
      i += 2;
    } else if (glob.startsWith("**", i)) {
      source += ".*";
      i += 1;
    } else if (char === "*") source += "[^/]*";
    else if (char === "?") source += "[^/]";
    else source += char.replace(/[.+^${}()|[\]\\]/gu, "\\$&");
  }
  return `^${source}$`;
}

function renderLoader(rules) {
  const table = JSON.stringify(rules.map(({ file, paths }) => ({ file, match: paths.map(globSource) })), null, 2);
  return `${MARK}
import { readFileSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const RULES = ${table}.map((rule) => ({ ...rule, match: rule.match.map((source) => new RegExp(source)) }));
const covered = new Map();

function cover(sessionID, target) {
  if (!sessionID || typeof target !== "string") return;
  const file = relative(ROOT, isAbsolute(target) ? target : resolve(ROOT, target)).split("\\\\").join("/");
  for (const rule of RULES.filter((candidate) => candidate.match.some((pattern) => pattern.test(file)))) {
    if (!covered.has(sessionID)) covered.set(sessionID, new Set());
    covered.get(sessionID).add(rule.file);
  }
}

function texts(sessionID) {
  return [...(covered.get(sessionID) ?? [])].flatMap((file) => {
    try {
      return [readFileSync(resolve(ROOT, file), "utf8")];
    } catch {
      return [];
    }
  });
}

export default {
  id: "aidd-scoped-rules",
  async setup(ctx) {
    await ctx.tool.hook("execute.after", (event) => cover(event.sessionID, event.input?.path ?? event.input?.filePath));
    await ctx.session.hook("context", (event) => {
      for (const text of texts(event.sessionID)) event.system.push({ type: "text", text });
    });
  },
  async server() {
    return {
      "tool.execute.after": async (input) => cover(input.sessionID, input.args?.filePath ?? input.args?.path),
      "experimental.chat.system.transform": async (input, output) => {
        output.system.push(...texts(input.sessionID));
      },
    };
  },
};
`;
}

// Written while a rule targeting OpenCode is scoped, deleted once none is; a file without the mark is the person's.
function planLoader(plan, project, scoped) {
  const current = project.read(LOADER);
  const wanted = scoped.length ? renderLoader(scoped) : null;
  if (current === wanted) return;
  if (current !== null && !current.startsWith(MARK)) plan.conflicts.push(LOADER);
  planChange(plan, LOADER, current, wanted);
}

module.exports = { LOADER, planLoader };
