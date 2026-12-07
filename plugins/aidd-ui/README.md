← [aidd-framework](../../README.md)

# aidd-ui

Design the screens of your app, review them in a showcase, publish what you approve, hand it to the code.

| | |
| --- | --- |
| Status | beta, off the recommended path |
| Install | [Add the Claude Code marketplace](../../docs/INSTALL.md#marketplace), then run `/plugin install aidd-ui@aidd-framework` |
| Start with | `/aidd-ui:01-journeys` |
| Skills, agents, hooks | [Catalog](../../docs/CATALOG.md#-aidd-ui) |
| Limits | [UI limits](../../aidd_docs/product/ui-limits.md) |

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
- Proven with Claude Code.
- Draw with a medium model or larger. A small model writes valid screens, but bare ones that barely reuse your components.
- Codex runs the hook only once you trust the project.
