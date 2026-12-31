← [aidd-framework](../../README.md)

# aidd-ui

Design the screens of your app, review them in a showcase, publish what you approve, hand it to the code.

| | |
| --- | --- |
| Status | beta, off the recommended path |
| Install | [Add the Claude Code marketplace](../../docs/INSTALL.md#marketplace), then run `/plugin install aidd-ui@aidd-framework` |
| Start with | `/aidd-ui:01-journeys` |
| Skills, agents, hooks | [Catalog](../../docs/CATALOG.md#-aidd-ui) |
| Limits | [Yours](#limits), [the engine's](../../aidd_docs/product/ui-limits.md) |

## How it works

```mermaid
flowchart LR
  J["01 journeys"] --> B["02 brand"] --> F["03 foundations"] --> C["04 components"] --> S["05 screens"] --> R["06 review"] --> H["07 handoff"]
  R -->|"you mark OK or Revise"| V[("showcase")]
  V -->|"paste back"| R
```

Each skill writes under `aidd_docs/ui/`. The showcase is `aidd_docs/ui/showcase/index.html`, a file to open in any browser.

## Start

1. Install; its hook needs `node` on `PATH`.
2. Run the seven skills in order. Each stops if the one before is missing.
3. Open the showcase, mark each record OK or Revise, paste the copy back into `/aidd-ui:06-review`.

## Scope

- Designs and validates screens. It never writes your app's code: `07-handoff` writes the task's `ui.md`, which any implementer reads.
- `08-audit` lists the gaps between the design and the code in a report, and fixes none.

## Limits

- Proven with Claude Code. On Codex a change is often written before you agree: it stays proposed, but a token change may reach your code and a retired component is deleted.
- Draw with a medium model or larger. A small model writes valid screens, but bare ones that barely reuse your components, and it waits for you less.
- Codex runs the hook only once you trust the project.
- Your verdicts stay in the browser until you paste them back, under the showcase folder's path: a moved or renamed project starts its review empty.
- A token change stops at `aidd_docs/ui/`. `validate` names what your code still holds until it follows.
- `ui.md` asks for captures of the real app that your tests cannot take: you save them.
- A page is checked in its base theme, at a phone and a desktop width. Another theme, or what lies below the fold, is not looked at.
- A session not allowed to delete leaves its working file in the project, and names it.
