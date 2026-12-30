const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const yaml = require("js-yaml");

const workflow = yaml.load(fs.readFileSync(path.resolve(__dirname, "../../.github/workflows/opencode.yml"), "utf8"));
const { opencode, "review-request": request, review } = workflow.jobs;
const step = (job, name) => {
  const found = job.steps.find((candidate) => candidate.name === name);
  assert.ok(found, `step "${name}"`);
  return found;
};

const ALEX = 8973343;
const BAPTISTE = 119650761;
const REPO = "acme/widgets";

const submission = ({ user = ALEX, state = "commented", body = "Look at this.", from = REPO, open = true, id = 7 } = {}) => ({
  repository: { full_name: REPO },
  review: { id, state, body, user: { id: user, login: "someone" }, commit_id: "c".repeat(40) },
  pull_request: { number: 12, state: open ? "open" : "closed", title: "A title", body: "A body", head: { repo: from && { full_name: from } } },
});

/** Evaluates the workflow's own expression, so the test reads the condition GitHub reads. */
function holds(expression, event, eventName = "pull_request_review") {
  const evaluate = new Function("github", "contains", "fromJSON", `return Boolean(${expression.replace(/\b(repo|review|user|head)\./g, "$1?.")});`);
  return evaluate({ event, event_name: eventName, repository: REPO }, (list, item) => list.includes(item), JSON.parse);
}

/** Runs a step's own script under a fake `gh` whose comments live in a file. */
function runStep(script, { event, comments = [], reviewComments = [], env = {}, files = {} }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "opencode-review-"));
  try {
    const write = (name, content) => {
      fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
      fs.writeFileSync(path.join(dir, name), content);
    };
    write("event.json", JSON.stringify(event));
    write("issue-comments.json", JSON.stringify(comments));
    write("review-comments.json", JSON.stringify(reviewComments));
    write("output", "");
    for (const [name, content] of Object.entries(files)) write(name, content);
    write(
      "bin/gh",
      `#!${process.execPath}
const fs = require("node:fs");
const args = process.argv.slice(2);
const store = ${JSON.stringify(path.join(dir, "issue-comments.json"))};
const url = args.find((arg) => arg.startsWith("repos/")) ?? "";
const method = args.includes("--method") ? args[args.indexOf("--method") + 1] : "GET";
if (method === "GET") {
  process.stdout.write(fs.readFileSync(url.includes("/pulls/") ? ${JSON.stringify(path.join(dir, "review-comments.json"))} : store, "utf8"));
} else {
  const { body } = JSON.parse(fs.readFileSync(args[args.indexOf("--input") + 1], "utf8"));
  const all = JSON.parse(fs.readFileSync(store, "utf8"));
  const edited = method === "PATCH" ? all.find((comment) => url.endsWith("/issues/comments/" + comment.id)) : undefined;
  if (edited) edited.body = body;
  else if (method === "POST" && url.endsWith("/issues/12/comments")) all.push({ id: all.length + 100, user: { login: "aidd-bot[bot]" }, body });
  else process.exit(9);
  fs.writeFileSync(store, JSON.stringify(all));
}
`
    );
    fs.chmodSync(path.join(dir, "bin/gh"), 0o755);
    const result = spawnSync("bash", ["-e", "-c", script], {
      cwd: dir,
      encoding: "utf8",
      env: {
        PATH: `${path.join(dir, "bin")}${path.delimiter}${process.env.PATH}`,
        GITHUB_EVENT_PATH: path.join(dir, "event.json"),
        GITHUB_OUTPUT: path.join(dir, "output"),
        RUNNER_TEMP: dir,
        REPO,
        NUMBER: "12",
        REVIEW_ID: String(event.review.id),
        ...env,
      },
    });
    const read = (name) => (fs.existsSync(path.join(dir, name)) ? fs.readFileSync(path.join(dir, name), "utf8") : undefined);
    return { status: result.status, stderr: result.stderr, output: read("output"), comments: JSON.parse(read("issue-comments.json")), request: read("review/request.md") };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("a review by either allowed account starts the automatic review", () => {
  for (const user of [ALEX, BAPTISTE]) assert.equal(holds(request.if, submission({ user })), true, String(user));
});

test("a review by anyone else starts nothing", () => {
  assert.equal(holds(request.if, submission({ user: 1 })), false);
});

test("a review of a fork, of a deleted fork or of a closed pull request starts nothing", () => {
  assert.equal(holds(request.if, submission({ from: "stranger/widgets" })), false);
  assert.equal(holds(request.if, submission({ from: null })), false);
  assert.equal(holds(request.if, submission({ open: false })), false);
});

test("a submitted review never starts the agent that writes code", () => {
  assert.equal(holds(opencode.if, { ...submission({ body: "/opencode fix it" }), comment: { user: {}, body: "" } }), false);
});

const wanted = (review, reviewComments = []) => {
  const { status, stderr, output } = runStep(step(request, "Tell a review from a reply").run, { event: submission(review), reviewComments });
  assert.equal(status, 0, stderr);
  return output.trim();
};

test("remarks on lines are a review, even without a general message", () => {
  assert.equal(wanted({ body: null }, [{ id: 1 }, { id: 2, in_reply_to_id: 9 }]), "wanted=true");
});

test("replies alone are not a review", () => {
  assert.equal(wanted({ body: null }, [{ id: 1, in_reply_to_id: 9 }]), "wanted=false");
  assert.equal(wanted({ body: " \n" }, [{ id: 1, in_reply_to_id: 9 }]), "wanted=false");
});

test("an approval, a request for changes or a general message is a review on its own", () => {
  assert.equal(wanted({ state: "approved", body: null }), "wanted=true");
  assert.equal(wanted({ state: "changes_requested", body: null }), "wanted=true");
  assert.equal(wanted({ body: "Please check the cache." }), "wanted=true");
});

test("the review job runs only for what the first job called a review", () => {
  assert.equal(review.needs, "review-request");
  assert.equal(review.if, "needs.review-request.outputs.wanted == 'true'");
  assert.equal(request.outputs.wanted, "${{ steps.request.outputs.wanted }}");
});

test("the agent receives the reviewer's message and each remark with its place", () => {
  const { status, stderr, request: text } = runStep(step(review, "Gather what the reviewer said").run, {
    event: submission({ body: "Check the cache." }),
    reviewComments: [{ path: "src/a.js", line: 4, body: "Why twice?" }, { path: "src/b.js", line: null, original_line: 9, body: "Too long." }],
  });
  assert.equal(status, 0, stderr);
  for (const part of ["A title", "A body", "Check the cache.", "src/a.js:4", "Why twice?", "src/b.js:9", "Too long."]) assert.ok(text.includes(part), part);
});

const publish = (options = {}) => {
  const { id = 7, outcome = "success", reply = "One finding.", comments = [] } = options;
  return runStep(step(review, "Post the review").run, {
    event: submission({ id }),
    comments,
    files: reply === null ? {} : { "reply.md": reply },
    env: { AGENT_OUTCOME: outcome, APP_SLUG: "aidd-bot", COMMIT: "c".repeat(40), RUN_URL: "https://example.test/run" },
  });
};

test("each submission gets one answer, whatever fails and is retried between them", () => {
  let { comments } = publish({ id: 7, outcome: "failure", reply: "" });
  ({ comments } = publish({ id: 8, reply: "Answer to the second.", comments }));
  ({ comments } = publish({ id: 7, reply: "Answer to the first.", comments }));
  assert.equal(comments.length, 2);
  assert.match(comments[0].body, /Answer to the first\./);
  assert.doesNotMatch(comments[0].body, /did not finish/);
  assert.match(comments[1].body, /Answer to the second\./);
});

test("an answer already posted survives a retry that fails", () => {
  const { comments } = publish({ reply: "Kept." });
  const retried = publish({ outcome: "failure", reply: "", comments });
  assert.deepEqual(retried.comments, comments);
});

test("a marker someone else wrote, or one quoted inside an answer, is never edited", () => {
  const marker = publish().comments[0].body.split("\n")[0];
  const others = [
    { id: 1, user: { login: "stranger" }, body: `${marker}\nmine` },
    { id: 2, user: { login: "aidd-bot[bot]" }, body: `quoting ${marker}` },
  ];
  const { comments } = publish({ comments: others });
  assert.deepEqual(comments.slice(0, 2), others);
  assert.equal(comments.length, 3);
});

test("an empty or missing answer is reported as a failure, and fails the job", () => {
  for (const reply of ["", " \n", null]) {
    const { status, comments } = publish({ reply });
    assert.notEqual(status, 0);
    assert.match(comments[0].body, /did not finish/);
  }
});

test("an answer over GitHub's limit is cut, and says so", () => {
  const { status, comments } = publish({ reply: "é".repeat(70000) });
  assert.equal(status, 0);
  assert.ok(comments[0].body.length < 65536);
  assert.match(comments[0].body, /cut/i);
});

test("the agent starts outside the reviewed code, whose own configuration would run beside the key", () => {
  const checkout = review.steps.find((candidate) => candidate.uses?.startsWith("actions/checkout@"));
  assert.equal(checkout.with.path, "pr");
  assert.equal(checkout.with.ref, "${{ github.event.review.commit_id }}");
  assert.equal(checkout.with["persist-credentials"], false);
  const agent = step(review, "Review the changes");
  assert.equal(agent["working-directory"], undefined);
  assert.doesNotMatch(agent.run, /\bcd\b/);
  const holders = review.steps.filter((candidate) => JSON.stringify(candidate).includes("OPENCODE_API_KEY"));
  assert.deepEqual(holders, [agent]);
  assert.ok(!JSON.stringify(agent).includes("GH_TOKEN"));
});

test("the reviewing agent is denied everything but reading and searching", () => {
  const { run } = step(review, "Allow reading only");
  const { permissions } = JSON.parse(/<<'JSON'\n([\s\S]*?)\nJSON/.exec(run)[1]);
  const [first, ...rest] = permissions;
  assert.deepEqual(first, { action: "*", resource: "*", effect: "deny" }, "the last match wins, so the denial comes first");
  assert.deepEqual(rest.map(({ action, effect }) => `${effect} ${action}`), ["allow read", "allow glob", "allow grep"]);
});

test("a symbolic link in the reviewed code cannot lead the agent outside it", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "opencode-review-git-"));
  try {
    // A hook exports GIT_DIR, which would send these commits to this repository.
    const outsideAnyHook = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")));
    const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: path.join(dir, "pr"), encoding: "utf8", env: outsideAnyHook }).trim();
    fs.mkdirSync(path.join(dir, "pr"));
    git("init", "-q");
    fs.writeFileSync(path.join(dir, "pr/a.txt"), "one\n");
    git("add", ".");
    git("commit", "-qm", "base");
    const base = git("rev-parse", "HEAD");
    fs.writeFileSync(path.join(dir, "pr/a.txt"), "two\n");
    fs.symlinkSync("/etc/passwd", path.join(dir, "pr/link"));
    git("add", ".");
    git("commit", "-qm", "change");
    const { status, stderr } = spawnSync("bash", ["-e", "-c", step(review, "Write the diff").run], { cwd: dir, encoding: "utf8", env: { PATH: process.env.PATH, BASE: base, COMMIT: git("rev-parse", "HEAD") } });
    assert.equal(status, 0, stderr);
    const diff = fs.readFileSync(path.join(dir, "review/changes.diff"), "utf8");
    assert.match(diff, /-one\n\+two/);
    assert.match(diff, /b\/link/);
    assert.equal(fs.existsSync(path.join(dir, "pr/a.txt")), true);
    assert.throws(() => fs.lstatSync(path.join(dir, "pr/link")));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("the reviewing job can neither write code nor hold a write token before the agent ends", () => {
  assert.ok(!Object.values(review.permissions).includes("write"));
  const names = review.steps.map((candidate) => candidate.name ?? candidate.uses);
  const token = review.steps.findIndex((candidate) => candidate.uses?.startsWith("actions/create-github-app-token@"));
  assert.ok(token > names.indexOf("Review the changes"));
  assert.deepEqual(Object.keys(review.steps[token].with).filter((key) => key.startsWith("permission-")), ["permission-pull-requests"]);
});

// GitHub keeps one waiting run per group and cancels the others: the comments of one review
// arrive together, so a group they share drops all but the last.
test("no submission waits in a group where another run could cancel it", () => {
  assert.equal(workflow.concurrency, undefined);
  assert.equal(request.concurrency, undefined);
  assert.equal(review.concurrency, undefined);
  assert.ok(opencode.concurrency.group);
  assert.equal(opencode.concurrency["cancel-in-progress"], false);
});
