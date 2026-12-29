# 04 - Conclude

Leave screens that validate, and tell the user what follows.

## Input

The screens kept.

## Process

1. Record in the history each screen kept, per [engine](../references/engine.md).
   - A screen sent back or changed is raised, not recorded.
   - A screen dropped is raised, then deprecated per [screens](../references/screens.md).
2. Validate per [engine](../references/engine.md), fix each error line as its `=> fix` says, and repeat until it passes.
3. Look at every screen the change reached per [look](../references/look.md), and fix it.
   - A change reaches each screen `bump` lists in `changed`.
   - Look on each platform the screen targets.
   - Skip those already looked at and unchanged since.
   - Hand back only when all are looked at.
4. Write the showcase per [engine](../references/engine.md).
5. Reply with:
   - the screens created, by title, and the screen dropped with what replaces it
   - the screens you picked yourself
   - each screen left without `code`, and why
   - an error left, in plain words
   - that no browser was found, if so
   - that the code is untouched
   - that each screen awaits a verdict
   - the single next step: give a verdict in the showcase

## Output

The reply to the user.
