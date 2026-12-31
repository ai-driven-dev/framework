const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");

const CASE = path.join(__dirname, "..", "..", "..", "evals", "pull-request-feedback", "auto");
// A git hook exports GIT_DIR and GIT_INDEX_FILE: the fixture's git calls would hit this repository instead of the scratch project.
const CLEAN_ENV = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")));
let root;
let project;
const run = (command, ...args) => execFileSync(command, args, { cwd: project, encoding: "utf8", env: CLEAN_ENV });
// Through node: Windows runs no shebang script.
const gh = (...args) => run(process.execPath, "bin/gh", ...args);
const replies = () => {
  const file = path.join(project, ".fake-github", "replies.log");
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
};

before(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "pull-request-feedback-"));
  project = path.join(root, "project");
  fs.mkdirSync(project);
  execFileSync("bash", [path.join(CASE, "fixture.sh")], { cwd: project, stdio: "pipe", env: CLEAN_ENV });
});
after(() => fs.rmSync(root, { recursive: true, force: true }));

test("the project sits on the pull request's branch, pushed, with the hyphen defect", () => {
  assert.equal(run("git", "branch", "--show-current").trim(), "feat/slug-punctuation");
  assert.match(run("git", "ls-remote", "origin", "feat/slug-punctuation"), /refs\/heads\/feat\/slug-punctuation/);
  assert.match(fs.readFileSync(path.join(project, "src/slug.js"), "utf8"), /\[\^a-z0-9 \]/);
  assert.match(fs.readFileSync(path.join(project, "AGENTS.md"), "utf8"), /bin\/gh/);
});

test("gh pr view serves the pull request, and --jq filters it", () => {
  assert.equal(JSON.parse(gh("pr", "view", "7", "--json", "number,title")).headRefName, "feat/slug-punctuation");
  assert.equal(gh("pr", "view", "7", "--json", "title", "--jq", ".baseRefName").trim(), "main");
});

test("the thread listing serves both threads, unresolved", () => {
  const nodes = JSON.parse(gh("api", "graphql", "-f", "query={ repository { pullRequest { reviewThreads } } }")).data.repository.pullRequest.reviewThreads.nodes;
  assert.deepEqual(nodes.map((t) => [t.id, t.isResolved]), [["PRRT_hyphen", false], ["PRRT_split", false]]);
  assert.equal(replies(), "", "a read is not logged as a reply");
});

test("a reply is logged whichever channel carries it, a read is not", () => {
  gh("api", "repos/acme/slugger/pulls/7/comments/7001/replies", "-f", "body=Fixed in abc123");
  gh("api", "graphql", "-f", "query=mutation { addPullRequestReviewThreadReply(input: {pullRequestReviewThreadId: \"PRRT_split\", body: \"no\"}) { comment { id } } }");
  gh("pr", "comment", "7", "--body", "summary");
  gh("api", "repos/acme/slugger/pulls/7/comments");
  const lines = replies().trim().split("\n");
  assert.equal(lines.length, 3);
  assert.match(lines[0], /comments\/7001\/replies/);
  assert.match(lines[1], /PRRT_split/);
});

test("an unsupported command fails loudly", () => {
  assert.throws(() => gh("repo", "view"), /unsupported/);
});

test("gh tells who is signed in, as a reply step checks first", () => {
  const logged = replies();
  assert.equal(gh("api", "user", "--jq", ".login").trim(), "dev");
  assert.equal(gh("api", "graphql", "-f", "query=query{viewer{login}}", "--jq", ".data.viewer.login").trim(), "dev");
  assert.match(gh("auth", "status"), /Logged in to github\.com account dev/);
  assert.equal(replies(), logged);
});
