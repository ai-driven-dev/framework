# Review protocol

## Scope

- Review yourself, never with a subagent.
- Review every line of the files a row produces or lists under Accepted names, against its source and the code.
- Review a line outside the change set too.

## Content

Flag, with a reason and a location, when:

- a path is missing from the tree;
- a command or commit type disagrees with its defining file, per [reading-sources.md](reading-sources.md), or would not run;
- a count or named tool disagrees with the manifests or workspace file;
- a claim is contradicted by the code or stale;
- the code shows a decision, convention or gotcha the file omits;
- its `description` no longer says what the file holds, or could name another file;
- a detected capability has no file;
- a fact belongs in another file, for write to dedup;
- the reader rules of [memory-rules.md](memory-rules.md) are breached; the machine rules are the script's check, never yours.

Never flag a line the code is silent on: memory holds what the code cannot show.

## Structure

- Propose a `description` for each file the script's `changes` lists without one, the team's own included.
- Keep a root file no row produces: it is the team's.
- Offer no move or new name for a root file in a row's Accepted names column: it is that row's file.
- Keep a file a row produces in `internal/` or `external/`: the team reads it on demand.
- Report a folder under `memory/` other than `internal/` and `external/` as `move <path> to <path>`; move nothing.
