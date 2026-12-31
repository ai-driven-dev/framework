# 01 - Prepare

Settle the folder and the screens the code builds.

## Input

The request.

## Process

1. Find the engine per [engine](../references/engine.md).
   - If it is missing, stop and say so.
2. Take the folder the user named.
   - Else the task folder `aidd_docs/ui/history.md` names for this work.
   - Else, for new work the person names, one under `aidd_docs/tasks/`.
   - It need not exist, and is never asked about.
3. Take the validated screens the request names, else each one the history rows of that folder name.
   - If there is none, stop and say the screens are reviewed first.
4. Read [propose](02-propose.md).

## Output

The engine, the folder and the screens to propose.
