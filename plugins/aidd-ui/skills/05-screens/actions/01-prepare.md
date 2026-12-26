# 01 - Prepare

Settle which wireframes become screens.

## Input

The request.

## Process

1. Find the engine per [engine](../references/engine.md).
   - If it is missing, stop and say so.
2. Read `aidd_docs/ui/`, then name the [case](../references/cases.md).
3. If `aidd_docs/ui/system.md` is missing, stop and say so.
4. Take the wireframes the request names, else each one no screen dresses.
   - Add each screen a review marks `revise`, and each validated one the request changes: the comment, else the request, says what to change.
   - If there is none and the request drops no screen, stop and say so.
5. For each, list the components it expects.
   - If one is missing from `components/`, stop and name it.
   - Never create it: the components are written elsewhere.
6. Take the task folder the user named.
   - Else, for a change to a validated element, a new one under `aidd_docs/tasks/`, never one `history.md` already names.
   - Else the one `history.md` names for this work, any step.
   - Else, for new work the person names, one under `aidd_docs/tasks/`.
   - Never ask for it, and never mention it to the user.
   - It need not exist: only `history.md` rows cite it.
7. If the request drops a screen, name what replaces it, or none.
   - Read [conclude](04-conclude.md).
8. Ask once: should you pick the simple screens yourself?
   - Say you would follow their earlier picks.
   - Say they would see only the screens with a real choice.
   - Keep the answer.
9. For a change, edit each such screen as its comment, else the request, says.
   - Read [conclude](04-conclude.md).
10. Otherwise read [propose](02-propose.md).

## Output

- The case and the engine.
- The wireframes to dress.
- The task folder.
- Whether the user leaves simple screens to you.
