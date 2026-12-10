// Characterization corpus for scaffold-skill.cjs: every plan shape, refusal and file state it handles.
const plan = {
  name: "brainstorm",
  description: "Clarifies a vague intent, when the user wants to brainstorm.",
  actions: [
    { slug: "capture", title: "Capture", next: [{ to: "explore" }] },
    { slug: "explore", title: "Explore", next: [{ to: "explore", label: "ask questions" }, { to: "conclude" }] },
    { slug: "conclude", title: "Conclude", next: [{ to: "explore", label: "explore more" }, { end: "done" }] },
  ],
};
const single = { name: "changelog", description: "Writes a changelog.", actions: [{ slug: "write", title: "Write", next: [{ end: "written" }] }] };
const withChange = (base, change) => {
  const copy = structuredClone(base);
  change(copy);
  return copy;
};
const FOLDER = "$PROJECT/skill";
const file = (input, ...extra) => ({ input, args: ["$INPUT", FOLDER, ...extra] });
const stdin = (text) => ({ stdin: text, args: ["-", FOLDER] });
const args = (...list) => ({ args: list });
const refusal = (name, input) => ({ name, steps: [file(input)] });

module.exports = [
  // Usage
  { name: "usage: no argument", steps: [args()] },
  { name: "usage: one argument", steps: [args("$INPUT")] },
  { name: "usage: three arguments", steps: [file(plan, "extra")] },

  // Plan source
  { name: "reads the plan from a file", steps: [file(plan)] },
  { name: "reads the plan from stdin", steps: [stdin(JSON.stringify(plan))] },
  { name: "refuses a missing plan file", steps: [args("$PROJECT/absent.json", FOLDER)] },
  { name: "refuses a plan path that is a folder", setup: { "plans/keep": "" }, steps: [args("$PROJECT/plans", FOLDER)] },
  refusal("refuses a plan file that is not JSON", "{ not json"),
  { name: "refuses empty stdin", steps: [stdin("")] },
  { name: "refuses stdin that is not JSON", steps: [stdin("{")] },

  // Refusals of the plan check
  refusal("refuses an empty plan", {}),
  refusal("refuses a string plan", "plan"),
  refusal("refuses a missing name", withChange(plan, (p) => delete p.name)),
  refusal("refuses a missing description", withChange(plan, (p) => delete p.description)),
  refusal("refuses an empty name and description", withChange(plan, (p) => ((p.name = ""), (p.description = "")))),
  refusal("refuses a name not kebab-case", withChange(plan, (p) => (p.name = "Brain_Storm"))),
  refusal("refuses a path as name", withChange(plan, (p) => (p.name = "../../escaped"))),
  refusal("refuses a slug not kebab-case", withChange(plan, (p) => ((p.actions[0].slug = "Capture Now"), (p.actions[1].next = [{ to: "conclude" }])))),
  refusal("refuses every unkebab name at once", withChange(plan, (p) => ((p.name = "A"), (p.actions[2].slug = "B"), (p.actions[1].next = [{ to: "B" }])))),
  refusal("refuses a plan without actions", withChange(plan, (p) => delete p.actions)),
  refusal("refuses an empty action list", withChange(plan, (p) => (p.actions = []))),
  refusal("refuses an entry to an unknown action", withChange(plan, (p) => (p.entries = [{ to: "captur", label: "new" }]))),
  refusal("refuses two unlabeled entries", withChange(plan, (p) => (p.entries = [{ to: "capture" }, { to: "explore" }]))),
  refusal("refuses a next action the plan does not hold", withChange(plan, (p) => (p.actions[0].next = [{ to: "explor" }]))),
  refusal("refuses two unlabeled edges", withChange(plan, (p) => (p.actions[1].next = [{ to: "capture" }, { to: "conclude" }]))),
  refusal("refuses two unlabeled ends", withChange(plan, (p) => (p.actions[2].next = [{ end: "done" }, { end: "stopped" }]))),
  refusal("refuses an action with an empty outcome", withChange(plan, (p) => (p.actions[2].next = []))),
  refusal("refuses an action without a next key", withChange(plan, (p) => delete p.actions[2].next)),
  refusal("refuses every defect in one report", {
    entries: [{ to: "ghost" }, { to: "phantom" }],
    actions: [
      { slug: "Bad", title: "Bad", next: [] },
      { slug: "good", title: "Good", next: [{ to: "nowhere" }, { end: "a" }, { end: "b" }] },
    ],
  }),
  {
    name: "writes nothing, and keeps existing files, when the plan is refused",
    setup: { "skill/SKILL.md": "kept\n" },
    steps: [file(withChange(plan, (p) => (p.actions[2].next = [])))],
  },

  // Rendering
  { name: "draws a single action", steps: [file(single)] },
  { name: "draws several actions with branches and ends", steps: [file(plan)] },
  { name: "draws a name of several words as a title", steps: [file(withChange(single, (p) => (p.name = "write-a-long-changelog-2")))] },
  {
    name: "chains the read-next step through every branch",
    steps: [file(withChange(plan, (p) => (p.actions[2].next = [{ to: "explore", label: "explore more" }, { to: "capture", label: "start over" }, { end: "done" }])))],
  },
  {
    name: "puts the default edge last, after the labeled ones",
    steps: [file(withChange(plan, (p) => (p.actions[0].next = [{ to: "conclude" }, { to: "explore", label: "dig" }, { to: "conclude", label: "skip" }])))],
  },
  { name: "links only unlabeled targets without a connector", steps: [file(withChange(plan, (p) => (p.actions[0].next = [{ to: "conclude" }])))] },
  {
    name: "writes no read-next step for an action that only loops on itself",
    steps: [file(withChange(plan, (p) => (p.actions[0].next = [{ to: "capture", label: "again" }, { end: "stop" }])))],
  },
  { name: "writes no read-next step for an action that only ends", steps: [file(withChange(plan, (p) => (p.actions[2].next = [{ end: "done" }])))] },
  {
    name: "draws an entry per case",
    steps: [
      file({
        name: "changelog",
        description: "Writes or shows a changelog, when the user asks for one.",
        entries: [{ to: "write", label: "write it" }, { to: "show", label: "show it" }],
        actions: [
          { slug: "write", title: "Write", next: [{ end: "written" }] },
          { slug: "show", title: "Show", next: [{ end: "shown" }] },
        ],
      }),
    ],
  },
  { name: "draws one default entry beside labeled ones", steps: [file(withChange(plan, (p) => (p.entries = [{ to: "explore" }, { to: "conclude", label: "wrap up" }])))] },
  { name: "enters the first action when entries is empty", steps: [file(withChange(plan, (p) => (p.entries = [])))] },
  { name: "draws an unlabeled entry that is not the first action", steps: [file(withChange(plan, (p) => (p.entries = [{ to: "conclude" }])))] },
  { name: "draws an edge with neither target nor end", steps: [file(withChange(single, (p) => (p.actions[0].next = [{ label: "stray" }])))] },
  { name: "copies the plan text as written, dollar patterns included", steps: [file(withChange(plan, (p) => (p.description = "Costs $' and $& and $1 nothing, when the user asks.")))] },
  { name: "copies a title with dollar patterns", steps: [file(withChange(single, (p) => (p.actions[0].title = "Cost $& $' $1")))] },
  { name: "ignores unknown plan fields", steps: [file(withChange(single, (p) => ((p.extra = 1), (p.actions[0].note = "x"))))] },
  { name: "collapses a repeated slug in the check but writes each row", steps: [file(withChange(plan, (p) => (p.actions[2].slug = "capture")))] },
  { name: "writes the numbers past nine", steps: [file({ name: "long", description: "Many.", actions: Array.from({ length: 11 }, (_, i) => ({ slug: `a${i}`, title: `A${i}`, next: [i === 10 ? { end: "done" } : { to: `a${i + 1}` }] })) })] },
  { name: "writes into a nested folder", steps: [{ input: plan, args: ["$INPUT", "$PROJECT/deep/er/skill"] }] },

  // File states
  { name: "keeps everything on a second run", steps: [file(plan), file(plan)] },
  {
    name: "keeps an existing router and creates the missing actions",
    setup: { "skill/SKILL.md": "kept\n", "skill/actions/.keep": "" },
    steps: [file(plan)],
  },
  {
    name: "keeps a partial tree and creates the rest",
    setup: { "skill/actions/02-explore.md": "mine\n" },
    steps: [file(plan)],
  },
  { name: "keeps an empty existing file", setup: { "skill/SKILL.md": "" }, steps: [file(plan)] },
  { name: "keeps a dangling symlink", setup: { "skill/SKILL.md": { symlink: "nowhere" }, "skill/actions/.keep": "" }, steps: [file(single)] },
  { name: "keeps files named by a plan that grows", steps: [file(single), file(plan)] },
  {
    name: "keeps a file edited between runs",
    steps: [{ ...file(single), after: { "skill/actions/01-write.md": "edited\n" } }, file(single)],
  },
];
