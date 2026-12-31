# 02 - Run the cases

Measure the cases on the tools the change touches.

## Input

The cases, as `<flow>/<case>`; `*` matches any part.

## Process

1. Run the narrowest set, from the repository root.
   - One turn on Claude Code: `make eval EVAL_CASE='<case>' EVAL_RUNS=<n>`.
   - A wait and its answers on Claude Code, in tmux: `node scripts/eval/interactive.cjs --config <logged-in config folder> --case '<case>' --model <id> --runs <n>`.
   - Codex or OpenCode: `node scripts/eval/run.cjs --host codex|opencode --home <logged-in home> --case '<case>' --model <id> --runs <n>`, plus `--resume` to answer the waits.
2. Rerun a red case once with `--keep`, or `make eval`, which keeps its traces, and read the trace.
3. Delete the kept folders, which may hold a copy of the login.
4. A failure repeats: fix its cause, then read [01-write.md](01-write.md) to guard it with a case.

## Output

Passed runs out of total, per case, tool, model and commit.
