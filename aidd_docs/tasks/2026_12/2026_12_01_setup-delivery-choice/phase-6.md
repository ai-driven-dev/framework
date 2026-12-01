---
status: pending
---

# Instruction: A project marketplace shared with the team, for claude and copilot

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
└── cli/
    ├── scripts/
    │   └── host-recording.mjs ✏️
    ├── src/
    │   ├── composition/
    │   │   └── tool-profiles/
    │   │       ├── claude.ts ✏️
    │   │       └── copilot.ts ✏️
    │   ├── contexts/
    │   │   ├── host-registration/
    │   │   │   ├── application/
    │   │   │   │   └── register/
    │   │   │   │       └── marketplace/
    │   │   │   │           └── register-marketplace.ts ✏️
    │   │   │   └── domain/
    │   │   │       └── settings-declaration.ts ✏️
    │   │   ├── installation/
    │   │   │   └── application/
    │   │   │       └── sync/
    │   │   │           └── tracked-shared-settings.ts ✏️
    │   │   └── tools/
    │   │       └── domain/
    │   │           └── marketplace-entry.ts ✏️
    │   ├── orchestration/
    │   │   ├── setup/
    │   │   │   └── delivery/
    │   │   │       └── choose-delivery.use-case.ts ✏️
    │   │   └── sync/
    │   │       └── settings/
    │   │           └── sync-tool-settings-files.use-case.ts ✏️
    │   └── presentation/
    │       └── presenters/
    │           └── setup/
    │               └── setup.presenter.ts ✏️
    └── tests/
        ├── contexts/
        │   └── tools/
        │       └── domain/
        │           └── marketplace-entry.unit.test.ts ✏️
        ├── e2e/
        │   └── setup-shared-marketplace.e2e.test.ts ✅
        └── orchestration/
            └── sync/
                └── marketplace-sync-shared-hosted-entry.integration.test.ts ✅
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | Phase 4 sandbox; a `git init` project; recordings of task 1 | ready | cli |
| Happy path | Interactive `setup` in the project, claude, hosted release verified | first option "Marketplace, shared with the team"; `.claude/settings.json` holds `extraKnownMarketplaces.aidd-framework` with the Git source at `claude-<release>` and `enabledPlugins` for each plugin; no absolute path in it; `git status` shows only committed-intent files; record `shared-marketplace` | cli |
| Happy path | Same for copilot | `.github/copilot/settings.json` holds the same declaration and `enabledPlugins`; record `shared-marketplace` | cli |
| Happy path | `aidd sync` afterwards | the hosted entry stays in the committed file; a local-path entry is still evicted | cli |
| Happy path | `aidd status` after setup | no drift reported on the committed settings file | cli |
| Edge case | No verified hosted release (`--source local`, `HEAD`) | claude: "this machine only" first, then Files; copilot: Files only, no question | cli |
| Edge case | `--delivery marketplace --catalog local` for copilot at project scope | exit 1, the spec's hosted-only text | cli |
| Edge case | Switch shared to files, and files to shared | committed declaration removed, files written, and the reverse; confirmation as phase 3 for claude | cli |
| Edge case | Shared marketplace at `claude-<release>` while the machine holds `aidd-framework` from the local build or another tag | per open point 12: refused with the spec's cross-scope text, or the declaration follows the machine's tag; never a repoint of the user registration | cli |
| Edge case | Project `clean` on a shared registration | declaration and refs removed from the committed file through the host or the tracked merge; user registration untouched | cli |
| Teardown | Remove the sandbox | temp root gone | system |

## Tasks to do

### `1)` Measure, then settle the writer

> Two writers on one hashed file is the drift `claude.ts` already warns about.

1. Open points 5, 6, 7 and 12 by hand; then recorder steps for claude in a `git init` project: `add-git-project-scope` (`--scope project`), `install-project-scope`, `add-local-scope`, capturing `<project>/.claude/settings.json`, `.claude/settings.local.json` and `git check-ignore`; `pnpm record:host claude`.
2. Settle the spec's writer question with the maintainer. Default, if claude writes only the two keys and keeps the rest of the file byte for byte: claude's own `--scope project`, then `tracked-shared-settings.ts` re-records the file's hash. Otherwise: AIDD writes the two keys through the tracked merge and runs no `--scope project` call, as for copilot. Close the spec's open question.

### `2)` A hosted entry belongs in the committed file

> Only a machine path is kept out.

1. `marketplace-entry.ts`: `sharedMarketplaceKey` answers the name for a Git source.
2. `settings-declaration.ts` and `sync-tool-settings-files.use-case.ts`: eviction removes an entry whose source is a local path, never a Git one.

### `3)` Register shared or local at project scope

> The route decides the arguments; the profile holds them.

1. `register-marketplace.ts`: a `shared` route uses `sharedProjectArgs` (claude) or the declarative write (copilot, and claude if task 1 chose it), always with a hosted location; the local route keeps `scopeArgs.project` and accepts either location.
2. `claude.ts`, `copilot.ts`: comments updated with the measured behaviour; no new field unless task 1 needs one.
3. `choose-delivery.use-case.ts`: `shared-marketplace` offered and recorded per phase 1's rule.
4. `setup.presenter.ts`: `Installed on claude (marketplace, shared with the team, hosted <release>)`, and a next-step line telling to commit the settings file.

### `4)` Plants and mutation

> Each guard reddens its own test only.

1. Plants: write a local build into the committed file; evict a Git entry; register shared without a hosted location; touch the user registration from the project; report drift after the host's own write.
2. `pnpm test:mutation:host-registration`, `pnpm test:mutation:installation`, `pnpm test:mutation:tools` on the changed files; no survivor.

### `5)` Real hosts (maintainer)

> A teammate's view, with two throwaway homes.

1. With the phase 2 environment exported and a hosted release `vN`:

```sh
node "$AIDD" setup --ide claude,copilot --plugins recommended --source remote --release vN --delivery marketplace --yes
git add -A && git commit -qm shared && cat .claude/settings.json .github/copilot/settings.json
export HOME="$SANDBOX/teammate" && mkdir -p "$HOME"
export XDG_CONFIG_HOME="$HOME/.config" XDG_CACHE_HOME="$HOME/.cache" XDG_DATA_HOME="$HOME/.local/share"
export CLAUDE_CONFIG_DIR="$HOME/.claude" CODEX_HOME="$HOME/.codex" COPILOT_HOME="$HOME/.copilot" COPILOT_CACHE_HOME="$HOME/.cache/copilot" AIDD_USER_CONFIG_DIR="$HOME/.config/aidd"
claude plugin list --json; copilot plugin list --json
```

2. Expected: both files name the hosted URL at `<tool>-vN` and no local path. In the teammate home, record what each host does with the committed declaration (open points 5 and 7); a session opened for it is deleted afterwards.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | recordings committed; the writer chosen and the spec's open question closed |
| 2 | a Git entry survives sync; a local-path entry is still evicted |
| 3 | every e2e row passes on the built CLI; nothing machine-local lands in a committed file |
| 4 | each plant reddens its own test only; no surviving mutant on the changed files |
| 5 | a teammate's host sees the hosted declaration and nothing machine-local |
