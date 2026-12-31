# 01 - Write a case

Write one case that turns red when the behavior it names breaks.

## Input

The skill or flow, and the behavior to guard.

## Process

1. Copy the closest case to `evals/<flow>/<case>/`, and set the same name in its `case.yaml`.
2. Write the user's request in `prompt.md`, with the plugins to load in its front matter.
3. Write one file per expectation in `graders/`.
   - The result or a promised step: `file_exists`, `regex`, `tool_used` or `tool_order`.
   - Short text only: `llm`, unscored outside Claude Code.
4. For a flow that waits, add `resume/<answer>/` with its `reply.md` and its own `graders/`.
5. Read [02-run.md](02-run.md) and run the case.

## Output

The case is green, and red once the behavior is broken on purpose.
