---
status: pending
---

# Instruction: A preset registers the hosted variant and switches the host itself

> Not shipped: the fallback cut line applies, `--provider` stays on the local pinned build. Claude lists a Git registration as `{source:"git",url,ref}`, which nothing parses yet, and Codex's list carries no ref, so the pinned release cannot be proven from the host. Follow-up: a recorder run per host, then this phase.

## Architecture projection

```txt
.
├── cli/
│   ├── src/
│   │   ├── composition/
│   │   │   └── contexts/
│   │   │       └── installation.ts ✏️
│   │   ├── contexts/
│   │   │   ├── host-registration/
│   │   │   │   ├── application/
│   │   │   │   │   └── register/
│   │   │   │   │       ├── marketplace/
│   │   │   │   │       │   ├── catalog-source-guard.ts ✏️
│   │   │   │   │       │   ├── reclaim-dead-registration.ts ✏️
│   │   │   │   │       │   └── register-marketplace.ts ✏️
│   │   │   │   │       ├── native-catalog-proof.ts ✏️
│   │   │   │   │       └── settle-marketplaces.ts ✏️
│   │   │   │   └── ports/
│   │   │   │       └── host-actions.ts ✏️
│   │   │   └── installation/
│   │   │       └── application/
│   │   │           └── marketplace/
│   │   │               └── cache-built-marketplace.use-case.ts ✏️
│   │   ├── orchestration/
│   │   │   ├── agent-models/
│   │   │   │   ├── refresh-agent-plugins.use-case.ts ✏️
│   │   │   │   └── set-agent-models.use-case.ts ✏️
│   │   │   └── setup/
│   │   │       └── run-setup.use-case.ts ✏️
│   │   └── presentation/
│   │       └── controllers/
│   │           └── setup/
│   │               └── setup.controller.ts ✏️
│   └── tests/
│       ├── contexts/
│       │   └── host-registration/
│       │       └── application/
│       │           └── register/
│       │               └── marketplace/
│       │                   └── register-marketplace.unit.test.ts ✏️
│       └── orchestration/
│           └── marketplace/
│               └── register-marketplace.use-case.unit.test.ts ✏️
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | recorded host fixtures (phase 6), fake activator | host holds the local `aidd-framework` | system |
| Happy path | `setup --provider anthropic --ide claude` | warning on lost options, remove, add `#claude-models-<release>`, plugins reinstalled, provenance recorded as Git | cli |
| Happy path | rerun with the same choice | no remove, no add | cli |
| Happy path | `setup --ide claude` (session) on a variant host | switched back to the local build, same warning first | cli |
| Edge case | non-interactive switch away from a Claude catalog without `--yes` | refused before any remove, host unchanged | cli |
| Edge case | variant tag missing on the remote | local pinned build, warning names the missing tag | cli |
| Edge case | remove refused by the host | nothing added, run reports the host and exits non-zero | cli |
| Edge case | `--model` on a variant host | switched to the local build: custom is never hosted | cli |
| Teardown | sandbox run: `aidd clean --global --force`, delete created chats | isolated homes empty | cli |

## Tasks to do

### `1)` A Git registration target

> Registration takes a built directory or a URL at a ref.

1. Red: `register-marketplace.unit`: Git target added through `addGitMarketplace`, proven by the phase 6 parser; `host-actions.contract` covers the verb if `HostActions` is widened.
2. `RegistrationTarget` gains `git?: { url, ref }`; identity read from the catalog name `aidd-framework`, never from a built dir.

### `2)` Switch between catalogs

> Detect the held channel; remove, add, reinstall when it differs.

1. Red: guard and reclaim tests for local to variant, variant to local, same channel; Claude loss warning and confirmation before remove; non-interactive without `--yes` refused.
2. Reuse `replaceRegistration` with a Git source; the installation skips the local build for a hosted target.
3. Move the model choice ahead of install: `setup.controller.ts` hands it to `RunSetup`, which records it and picks hosted when the profile answers `hostedVariant` for the chosen provider and no override is set; `SetAgentModels` and `RefreshAgentPlugins` no longer rebuild what setup just registered.

### `3)` Sandboxed real-binary checks

> Prove the switch on the real hosts, never the real homes.

1. Isolated `HOME`, `CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `COPILOT_HOME`; rehearsal remote from phase 4 served on 127.0.0.1.
2. Claude: preset, back to session, preset; installed agents carry `model: haiku`/`opus` then none.
3. Codex: same; read the installed agent `.toml` after each switch (open point).
4. Copilot: `--provider openai` shows the warning; local build only.
5. Delete every chat created; list the real homes for changes.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | Mutation: prove a Git add as local, the proof test goes red |
| 2 | Mutation: skip the remove when channels differ, the switch test goes red; move the warning after the remove, the order test goes red; skip the `--yes` check, the refusal test goes red |
| 3 | Each host lands on the expected catalog after every switch; the real homes are unchanged |
