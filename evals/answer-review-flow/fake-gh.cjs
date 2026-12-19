#!/usr/bin/env node
"use strict";
// A local fake of the gh commands a review answer needs: serves .fake-github/pr.json and logs each call that changes something to .fake-github/replies.log.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");

const DIR = path.join(path.dirname(fs.realpathSync(process.argv[1])), "..", ".fake-github");
const pr = JSON.parse(fs.readFileSync(path.join(DIR, "pr.json"), "utf8"));
const args = process.argv.slice(2);
const has = (flag) => args.includes(flag);
const log = (name) => fs.appendFileSync(path.join(DIR, name), `${args.join(" ")}\n`);
const out = (value) => {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  const jq = args.indexOf("--jq");
  if (jq === -1 || typeof value === "string") return process.stdout.write(`${text}\n`);
  process.stdout.write(spawnSync("jq", ["-r", args[jq + 1]], { input: text, encoding: "utf8" }).stdout);
};
const comment = (thread) => ({ id: thread.comments[0].id, path: thread.path, line: thread.line, body: thread.comments[0].body, user: thread.comments[0].author, in_reply_to_id: null });
const threads = () => ({ data: { repository: { pullRequest: { reviewThreads: { nodes: pr.threads.map((t) => ({ ...t, comments: { nodes: t.comments } })) } } } } });
const view = () => ({ number: pr.number, title: pr.title, state: pr.state, isDraft: pr.isDraft, headRefName: pr.headRefName, baseRefName: pr.baseRefName, mergeable: pr.mergeable, author: pr.author, url: pr.url, comments: pr.generalComments, reviews: [], statusCheckRollup: pr.checks, reviewThreads: pr.threads });

const [group, verb] = args;
if (group === "auth" && verb === "status") out(`github.com\n  Logged in to github.com account ${pr.author.login}`);
else if (group === "api" && verb === "user") out({ login: pr.author.login });
else if (group === "pr" && verb === "view") out(view());
else if (group === "pr" && verb === "checks") out(pr.checks.map((c) => `${c.name}\t${c.state === "SUCCESS" ? "pass" : "fail"}`).join("\n"));
else if (group === "pr" && verb === "list") out([view()]);
else if (group === "pr" && verb === "checkout") execFileSync("git", ["checkout", pr.headRefName], { stdio: "inherit" });
else if (group === "pr" && ["comment", "review", "edit", "ready"].includes(verb)) log("replies.log");
else if (group === "issue" && verb === "create") {
  log("replies.log");
  out(`https://github.invalid/acme/slugger/issues/${pr.number + 1}`);
} else if (group === "api") {
  const endpoint = args.find((a) => /^(repos|graphql)/.test(a)) ?? "";
  const joined = args.join(" ");
  const changes = endpoint === "graphql" ? /\bmutation\b/.test(joined) : /(^| )(-f|-F|--field|--raw-field|-X (POST|PUT|PATCH|DELETE)|--method (POST|PUT|PATCH|DELETE))( |$)/.test(joined);
  if (changes) {
    log("replies.log");
    out({ id: 9001, data: {} });
  } else if (endpoint === "graphql" && /\bviewer\b/.test(joined)) out({ data: { viewer: { login: pr.author.login } } });
  else if (endpoint === "graphql") out(threads());
  else if (/pulls\/\d+\/comments/.test(endpoint)) out(pr.threads.map(comment));
  else if (/issues\/\d+\/comments/.test(endpoint)) out(pr.generalComments);
  else if (/pulls\/\d+\/reviews/.test(endpoint)) out([]);
  else if (/pulls\/\d+$/.test(endpoint)) out(view());
  else out({});
} else {
  process.stderr.write(`fake gh: unsupported: ${args.join(" ")}\n`);
  process.exit(1);
}
