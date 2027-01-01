← [aidd-framework](../../README.md)

# aidd-ui

Design the screens of your app, review them in a showcase, publish what you approve, hand it to the code.

| | |
| --- | --- |
| Status | stable, off the recommended path |
| Install | [Add the Claude Code marketplace](../../docs/INSTALL.md#marketplace), then run `/plugin install aidd-ui@aidd-framework` |
| Start with | `/aidd-ui:01-brand` |
| Skills, agents, hooks | [Catalog](../../docs/CATALOG.md#-aidd-ui) |
| Limits | [Yours](#limits), [the engine's](../../aidd_docs/product/ui-limits.md) |

## How it works

```mermaid
flowchart LR
  subgraph system["Design system, once per project"]
    B["01 brand"] --> F["02 foundations"] --> C["03 components"]
  end
  subgraph feature["Each feature"]
    J["04 journeys"] --> S["05 screens"] --> R["06 review"] --> H["07 handoff"]
  end
  subgraph code["Your code, by any implementer"]
    I["plan and build"] --> A["08 audit"]
  end
  system --> feature
  H -->|"ui.md"| I
  A -->|"gaps to fix"| I
```

Each skill writes under `aidd_docs/ui/`. The showcase is `aidd_docs/ui/showcase/index.html`, a file to open in any browser.

## Start

1. Install; its hook needs `node` on `PATH`.
2. Lay the design system with the first three, then run the next four for each feature. A skill stops when what it builds on is missing.
3. Open the showcase, mark each record OK or Revise, paste the copy back into `/aidd-ui:06-review`.

## Scope

- Designs and validates screens. It never writes your app's code: `07-handoff` writes the task's `ui.md`, which any implementer reads.
- `06-review` judges the design, before the code: you decide. `08-audit` judges the coded app against it, captures included, with no one needed: it lists the gaps, and fixes none.

## Design tools

Give a component or a screen the address of its page in Figma, Penpot, Storybook or any tool with one: ask for it in your own words. The showcase opens it, and `validate` warns once the design has moved past it.

Your design stays the source: a page never changes it by itself. Ask for what differs, as any change.

## Accessibility

The thresholds are those of WCAG 2.2 level AA. An error names its criterion.

| Checked in the design | Threshold | Criterion |
| --- | --- | --- |
| text on its background | 4.5:1, large text too, where the standard accepts 3:1 | 1.4.3 |
| focus colour on the background and the surface | 3:1 | 1.4.11 |
| height and width of a target, when the design sets them | 24px, or the floor your project raises | 2.5.8 |
| name of a button or a link | present | 4.1.2 |

This proves no conformity: the rest of the standard is not checked, and your app needs its own tests.

## Limits

- Proven with Claude Code, partly with Codex, not measured on Cursor, Copilot or OpenCode.
- On Codex, a colour asked for "in my app" is written in your code too, and a vague one is often chosen for you: ask for it in the design, with its value.
- A change you name in full is made at once: what it reaches goes back to review, which is where you agree.
- Draw with a medium model or larger. A small model writes valid screens, but bare ones that barely reuse your components, and it waits for you less.
- Codex runs the hook only once you trust the project.
- Your verdicts stay in the browser until you paste them back, under the showcase folder's path: a moved or renamed project starts its review empty.
- A token change stops at `aidd_docs/ui/`. `validate` names what your code still holds until it follows.
- `ui.md` asks for a capture of the real app per state: when your tests cannot take one, you save it. The audit names a state with none, and does not judge it.
- One capture per state means one width: the audit compares the app with its design at that width only.
- A page is checked in its base theme, at a phone and a desktop width. Another theme, or what lies below the fold, is not looked at.
- A session not allowed to delete leaves its working file in the project, and names it.
