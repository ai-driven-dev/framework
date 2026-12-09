---
status: pending
---

# Instruction: Hosts add a Git catalog at a ref and prove an install in a profile of their own

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
└── cli/
    ├── scripts/
    │   └── host-recording.mjs ✏️
    ├── src/
    │   ├── composition/
    │   │   ├── contexts/
    │   │   │   └── host-registration.ts ✏️
    │   │   └── tool-profiles/
    │   │       ├── claude.ts ✏️
    │   │       ├── codex.ts ✏️
    │   │       └── copilot.ts ✏️
    │   └── contexts/
    │       └── host-registration/
    │           ├── glossary.md ✏️
    │           ├── application/
    │           │   └── verify/
    │           │       ├── catalog-install-proof.ts ✅
    │           │       └── verify-catalog-install.use-case.ts ✅
    │           ├── contract/
    │           │   ├── host-registration.error.ts ✏️
    │           │   └── native-registration-spec.ts ✏️
    │           ├── domain/
    │           │   ├── native-registration/
    │           │   │   └── native-activation.ts ✏️
    │           │   └── verify/
    │           │       ├── git-catalog-source.ts ✅
    │           │       ├── install-proof.ts ✅
    │           │       └── isolated-environment.ts ✅
    │           ├── infrastructure/
    │           │   ├── host-cli-adapter.ts ✏️
    │           │   ├── plugin-list-parsers.ts ✏️
    │           │   └── isolated-host-profile-adapter.ts ✅
    │           └── ports/
    │               ├── host-cli-shape.ts ✏️
    │               └── verify/
    │                   ├── catalog-install-host.ts ✅
    │                   └── isolated-host-profiles.ts ✅
    └── tests/
        ├── contexts/
        │   ├── host-registration/
        │   │   ├── application/
        │   │   │   └── verify/
        │   │   │       └── verify-catalog-install.use-case.unit.test.ts ✅
        │   │   ├── domain/
        │   │   │   └── verify/
        │   │   │       ├── git-catalog-source.unit.test.ts ✅
        │   │   │       ├── install-proof.unit.test.ts ✅
        │   │   │       └── isolated-environment.unit.test.ts ✅
        │   │   ├── infrastructure/
        │   │   │   ├── isolated-host-profile-adapter.integration.test.ts ✅
        │   │   │   └── plugin-list-parsers.integration.test.ts ✏️
        │   │   ├── ports/
        │   │   │   └── catalog-install-host.contract.test.ts ✅
        │   │   └── testing/
        │   │       ├── catalog-install-host.contract.ts ✅
        │   │       ├── catalog-install-host.fake.ts ✅
        │   │       └── recorded-host-behavior.contract.ts ✏️
        │   └── tools/
        │       └── testing/
        │           └── profile-conformance.contract.ts ✏️
        ├── fixtures/
        │   └── hosts/
        │       ├── claude-2.1.330/ ❌
        │       ├── claude-<recorded version>/ ✅
        │       ├── codex-<recorded version>/ ✅
        │       └── copilot-<recorded version>/ ✅
        └── golden/
            ├── snapshots/
            │   └── tool-support/
            │       └── surface.json ✏️
            └── tool-support-surface.golden.test.ts ✏️
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | Maintainer gate: recorder serves a two-release catalog over smart HTTP on 127.0.0.1 and records add at a ref, install, list per host | new `observations.json` per host with every previous step plus the Git-catalog steps | cli |
| Happy path | Verify a catalog whose listed versions equal the expected ones, on the fake and on the recorded hosts | proof `verified`, every expected ref listed at its version | system |
| Edge case | A plugin listed at another version, or missing | proof names each mismatched or missing ref | system |
| Edge case | A host refuses the add or an install, or its list cannot be read | the existing native refusal (`throwRefusal`) with the host's detail, no list read | system |
| Edge case | Host binary not on the profile's `PATH` | `HostBinaryMissingError`, judged inside the opened profile, which is removed in `finally` | system |
| Edge case | Host hangs | the existing 120 s `HOST_COMMAND_TIMEOUT_MS` ends the call, reported as a refusal (written limit: one timeout for all verbs, Claude's clone takes up to 120 s itself) | system |
| Edge case | Ambient `CLAUDE_CODE_PLUGIN_DIRS`, `CLAUDE_CONFIG_DIR`, `GIT_DIR`, `GIT_CONFIG_COUNT`, an unrelated `FOO` set | the stub sees exactly the allow-listed set, none of these | system |
| Edge case | `open` with a redirect | the stub sees exactly one `insteadOf` pair built from it | system |
| Edge case | A profile declaring the unattended Git catalog without a marketplace build | conformance check fails | system |
| Teardown | Dispose the profile | its directory is gone, even when verification threw | system |

## Tasks to do

### `1)` Lock what the shared host surface does today

> Safety net before touching `HostCliAdapter` and the list parsers.

1. Run `host-actions.contract`, `host-behavior.contract`, `plugin-list-parsers.integration` and `pnpm test:e2e`; record the green baseline.
2. Add a characterization case per parser layout asserting today's `{ ref, enabled, scope }` rows on the recorded outputs, seen red by a planted change, then green.

### `2)` Declare the unattended Git catalog capability as profile data

> A tool says how its binary pins a ref without login, and which variables hold its state.

1. `native-registration-spec.ts`: add `unattendedGitCatalog` (`{ ref: { form: "url-fragment" } | { form: "flag"; flag: string }; stateVariables: readonly string[] }`) to `NativeActivationSpec`; readers take it from `cliShape().unattendedGitCatalog`, no answer method until a source caller needs one.
2. Declare it: claude `url-fragment`, `CLAUDE_CONFIG_DIR`; codex `flag --ref`, `CODEX_HOME`; copilot `url-fragment`, `COPILOT_HOME`, `COPILOT_CACHE_HOME`. Each comment names the spike's measured version. Cursor declares none: its marketplace verbs need login (spike: `Authentication required`).
3. `native-activation.ts` answers from the declaration; `host-cli-shape.ts` carries the ref form.
4. Conformance in `profile-conformance.contract.ts`: the capability requires a marketplace build contract; proven against a `ProfileBuilder` profile built to break it.
5. Tool-support golden: replace the `marketplace` field with `hostedCatalog: boolean`, derived from `cliShape().unattendedGitCatalog` and the marketplace build contract; `pnpm golden:update tool-support`, read the diff (claude, codex, copilot true; cursor, kimi, antigravity false).

### `3)` A narrow port for verification, satisfied by the host adapter

> The shared `HostActions` port is not widened.

1. `ports/verify/catalog-install-host.ts` (`CatalogInstallHost`): `isAvailable()`, `addGitMarketplace(source: GitCatalogSource, scope)`, `enablePlugin(ref, scope)`, `installedVersionsFrom(name): ReadonlyMap<string, string> | undefined`. A subfolder because `ports/` holds 9 files and gets two, one interface per file.
2. `domain/verify/git-catalog-source.ts`: pure mapping from `{ url, ref }` and the ref form to `add` arguments (`url#ref`, or `url --ref ref`).
3. `plugin-list-parsers.ts`: each layout also reads `version`; `ListedPlugin.version` optional.
4. `host-cli-adapter.ts`: gains `addGitMarketplace` and `installedVersionsFrom`, and an optional run context `{ env, home }` used by every spawn in place of the inherited env and `homedir()`. It satisfies `CatalogInstallHost` by shape; `HostActions` is unchanged.
5. Contract suite `catalog-install-host.contract.ts`, run on `catalog-install-host.fake.ts` and on the recorded hosts' replay.

### `4)` Recordings (maintainer gate)

> Phase 1 cannot finish until a maintainer runs the real binaries.

1. Extend `cli/scripts/host-recording.mjs` with a smart-HTTP served catalog (`git http-backend`) and steps `add-git-at-ref`, `install-from-git`, `plugin-list-from-git`, keeping every existing step.
2. Maintainer gate: `pnpm record:host claude|codex|copilot` on the pinned versions. Each new recording replaces its host's previous one (`newestRecording` reads only the newest, so `claude-2.1.330` becomes dead and is deleted); codex and copilot replace theirs when the version differs.
3. Existing replay suites stay green on the new recordings, or the diff is explained.

### `5)` A host profile of its own

> Verification never reads or writes the machine's host state.

1. `domain/verify/isolated-environment.ts`: pure function building the environment from an allow-list: `PATH`, `LANG`, `LC_ALL`, `TZ`, `HTTPS_PROXY`, `HTTP_PROXY`, `NO_PROXY` (and lowercase forms), `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`, `SSL_CERT_DIR`, `SYSTEMROOT`, `COMSPEC`, `PATHEXT` on Windows; then `HOME`, `USERPROFILE`, `XDG_CONFIG_HOME`, `XDG_CACHE_HOME`, `XDG_DATA_HOME`, `APPDATA`, `LOCALAPPDATA` and the profile's `stateVariables` under the profile; then the redirect pair when asked. Nothing else.
2. `ports/verify/isolated-host-profiles.ts`: `open(tool, options?: { redirect?: { from: string; to: string } }): Promise<IsolatedHostProfile>` with `host: CatalogInstallHost` and `dispose(): Promise<void>`.
3. `infrastructure/isolated-host-profile-adapter.ts`: `mkdtemp(join(tmpdir(), "aidd-host-profile-"))`, the environment above, a `HostCliAdapter` with that run context.
4. Integration test with a `#!/bin/sh` stub on a narrowed `PATH` printing its env and argv (Windows skipped, as the other real arms): asserts the stub sees exactly the allow-listed keys.
5. Once, locally, by a maintainer: a real verification with a snapshot of `~/.claude`, `~/.codex`, `~/.copilot`, `~/Library/Caches/copilot` before and after; no change allowed. Transcript in `run.md`.

### `6)` Prove an install

> The host installed every expected plugin at the expected version.

1. `domain/verify/install-proof.ts`: compares expected `{ plugin, version }` with the listed map for `<plugin>@aidd-framework`; returns `verified` or the mismatched and missing refs.
2. `application/verify/verify-catalog-install.use-case.ts` (`VerifyCatalogInstall`, deps: `IsolatedHostProfiles`): binary missing throws `HostBinaryMissingError`; open profile, `addGitMarketplace` at user scope, `enablePlugin` per plugin, read versions, decide, dispose in `finally` (no `catch`, allowed by `application-catches.arch.test.ts`, which counts catch clauses only). A refusal goes through `throwRefusal`, a mismatch `CatalogInstallMismatchError`, code and data only.
3. `application/verify/catalog-install-proof.ts`: request and result types; phase 3 moves them to `contract/` once orchestration imports them.
4. Wire `IsolatedHostProfiles` and the use case in `composition/contexts/host-registration.ts`.
5. Glossary: unattended Git catalog, isolated host profile, install proof.

### `7)` Plants and mutation

> Every guard red when its line breaks.

1. Plant per guard, each turning only its named test red: let one ambient variable outside the allow-list through; drop `COPILOT_CACHE_HOME` relocation; ignore the redirect; use `url#ref` for codex; accept a version mismatch; skip a missing plugin; skip `dispose` on a throw; skip the binary check; let a capability profile without a marketplace build pass conformance.
2. `pnpm test:mutation:host-registration`; kill the survivors on the new files.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | baseline green; each characterization case was seen red under its plant |
| 2 | golden diff lists exactly claude, codex, copilot as hosted; conformance fails on the broken profile |
| 3 | contract suite green on fake and recorded hosts; codex receives `--ref`, claude and copilot `#ref`; `HostActions` unchanged |
| 4 | recordings committed by a maintainer; every replay suite green |
| 5 | stub sees exactly the allow-listed keys; real home unchanged in the maintainer run |
| 6 | mismatch and missing refs reported by data; profile removed on success and on throw |
| 7 | each plant reddens its own test only; no surviving mutant on the new files |
