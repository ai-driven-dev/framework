# Idle menu

When ranks 1-3 are clear, the idle menu offers four choices.

| Slot | Choice              | Opens (installed members)                                             |
| ---- | ------------------- | -------------------------------------------------------------------- |
| 1    | start new work      | `aidd-orchestrator:01-sdlc`, `03-fix-bug` for a bug, `04-small-change` for a small change, `08-design-system` for its UI design, or `07-refine` for a fuzzy idea or ticket |
| 2    | improve the project | `aidd-dev:` `04-audit` · `06-test` · `aidd-orchestrator:06-refactor` |
| 3    | customize the AI    | the **missing** `aidd-context:` generators: rule `05-rule-generate`, workflow `04-skill-generate`, agent `06-agent-generate`, command `07-command-generate`, hook `08-hook-generate`, scheduled task `14-schedule-generate`, flow `15-flow-generate` |
| 4    | explore             | `aidd-context:11-explore` + anything not in 1-3                       |

- Slots 2 and 3 are umbrellas: a pick re-renders the member sub-list, a member pick runs. Slots 1 and 4 run directly.
- Installed members only. Drop an empty umbrella.
- Choices, not a chain: `OK` never walks the idle menu.
