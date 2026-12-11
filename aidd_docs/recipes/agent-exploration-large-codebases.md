# Make agent exploration efficient on large codebases

Answer precise legacy-code questions with verified evidence.

## Why

- **Problem**: finding reliable information and its source of truth in a large or legacy codebase is slow.
- **Solution**: a dedicated research agent retrieves evidence you can verify against a frozen revision.

## Steps to find and validate an answer

### 1) 🎯 Define the question

Choose one verifiable scenario.

1. **Describe**: inputs, behavior, exceptions.
2. **Freeze**: revision, local changes, searchable files/LOC, exclusions, languages, model/effort, tool versions.
3. **Prepare**: expected findings, required coverage, tolerated errors, maximum validation time. Keep expected findings out of the agent's prompt.

```bash
git rev-parse HEAD
git status --porcelain=v1
opencode --version
```

#### Linux example

Example: [Linux v6.12](https://github.com/torvalds/linux/tree/v6.12), with a case-sensitive checkout.

```text
Audit an upload service against Linux v6.12. Research only; no patch.

Its dirfd is O_PATH|O_DIRECTORY for a trusted ext4 directory U.
It calls openat2(dirfd, path, {
  flags=O_WRONLY|O_CREAT|O_EXCL|O_CLOEXEC, mode=0600, resolve=P
}, sizeof(struct open_how)).

Compare separate policies:
B = RESOLVE_BENEATH|RESOLVE_NO_MAGICLINKS|RESOLVE_NO_XDEV
R = RESOLVE_IN_ROOT|RESOLVE_NO_MAGICLINKS|RESOLVE_NO_XDEV.

U contains safe/, rel -> safe, abs -> /safe, final -> safe/missing
(dangling), mnt/ (an outside directory bind-mounted from the same ext4
filesystem), and proc/ (procfs for the service's PID namespace).
N is the service's open fd for an outside directory.

Classify object or errno, and the first decisive kernel branch, for:
safe/new, rel/new, /safe/new, ../safe/new, abs/new, final, mnt/new,
proc/self/fd/N/new. Fresh fixtures: directories exist; new/missing do not;
permissions allow access; LSM/nosymfollow restrictions are absent.

Separate variants: remove NO_XDEV; remove O_EXCL for final;
add RESOLVE_CACHED; combine BENEATH and IN_ROOT. Explain errno ordering.

Then allow descendant renames, including moving a resolved directory
outside U. Trace RCU-to-REF retries versus userspace EAGAIN and
rename_lock/mount_lock checks around "..". Does confinement persist
during subsequent writes? Recommend bounded retries without weakening P.

Return an outcome matrix, call chain, v6.12 citations, and explicit limits.
```

### 2) ▶️ Run the baseline

Use one agent with read-only research instructions. OpenCode v2 is the reference client; replace the model with one available to you.

1. **Prepare**: install [OpenCode v2](https://opencode.ai/v2/docs/) and create `.opencode/agents/codebase-research.md` using the [agent format](https://opencode.ai/v2/docs/agents).

```markdown
---
description: Answers repository questions with checked evidence.
mode: primary
permissions:
  - { action: "*", resource: "*", effect: deny }
  - { action: read, resource: "*", effect: allow }
  - { action: glob, resource: "*", effect: allow }
  - { action: grep, resource: "*", effect: allow }
---
Read project memory and relevant module instructions.
Search only the declared corpus; no web or delegation.
Trace the scenario, dependencies, and exceptions.
Cite files:symbols:lines and revision.
Separate facts, hypotheses, conflicts, and missing evidence.
Report discovery methods; label additional methods as a mixed trial.
Do not edit code or propose patches.
```

2. **Reset**: restore this permission list before every baseline, set every MCP server's `disabled` to `true`, and reload.
3. **Launch**: authenticate and choose a model.

```bash
opencode auth login
opencode models
RESEARCH_MODEL='openai/gpt-6.1-sol#max'
opencode reload
opencode mini --agent codebase-research --model "$RESEARCH_MODEL"
```

4. **Check**: require `read` and `grep` calls on a known file (`MAINTAINERS` for Linux).
5. **Measure**: fresh session, no `--continue`; submit the question, corpus, and revision, then start timing.

### 3) 🧭 Choose one alternative

Match the observed gap; prefer an existing setup. One tool is enough for a first comparison.

| Gap | Tool | Use when | Install |
| --- | --- | --- | --- |
| Symbols | Serena | Definitions or references are missing | [Serena install](https://oraios.github.io/serena/02-usage/010_installation.html) |
| Symbols in Claude Code | Claude LSP | You already use Claude Code | [Claude LSP](https://code.claude.com/docs/en/plugins/code-intelligence) |
| Vocabulary | Augment | Code names differ from the question's vocabulary | [Augment quickstart](https://docs.augmentcode.com/context-services/mcp/quickstart-open-code) |
| Remote repositories | Sourcegraph | Indexed remote revisions matter | [Sourcegraph MCP](https://sourcegraph.com/docs/api/mcp/client-integrations#opencode) |
| Another agent | Cursor ACP | You want a second agent inside your IDE | [Cursor ACP](https://cursor.com/docs/cli/acp) |
| Corpus control | Qdrant | You need to bound the indexed corpus | [Qdrant MCP](https://github.com/qdrant/mcp-server-qdrant/blob/v0.8.1/README.md) |

Scope: OpenCode v2, checked against v2.4.6; [native LSP is unsupported in v2](https://opencode.ai/v2/docs/migrate-v1/#supported-fields-without-direct-native-equivalents). Hosting affects retrieval; [model context](https://opencode.ai/v2/docs/models) can still leave your machine. Priorities guide selection, not performance.

### 4) 🔎 Test the alternative

Reuse the question, corpus, revision, instructions, and time budget. Keep the same model and effort within one comparison.

1. **Configure**: follow the install link above, then register the server with `opencode mcp add`.
2. **Check**: verify one known source; log the actual calls. An unused tool provides no evidence of benefit.
3. **Measure**: fresh session; submit the question and tool instruction, then start timing.

**Isolation**: inspect calls. Outside-corpus or web evidence invalidates the run; extra discovery methods make it a mixed trial. Claude and Cursor comparisons measure complete agents; record their models.

#### MCP trial startup

1. **Expose**: set `"codemode": false` in the server's `opencode.json` entry for direct [MCP tools](https://opencode.ai/v2/docs/mcp-servers#permissions).
2. **Restrict**: restore the baseline permissions and allow only the actions below. Enable that server; disable the others.
3. **Reload**: one shared server; one Qdrant MCP process per database. Require a tool call.

| Tool | Actions to allow |
| --- | --- |
| Serena | `serena_initial_instructions`, `serena_find_symbol`, `serena_find_referencing_symbols`, `serena_get_symbols_overview`, `serena_search_for_pattern` |
| Augment | `augment_codebase-retrieval` |
| Sourcegraph | `sourcegraph_code_finder`, `sourcegraph_read_file` |
| Qdrant | `qdrant_qdrant-find` |

Append entries in this form:

```yaml
- { action: augment_codebase-retrieval, resource: "*", effect: allow }
```

```bash
opencode reload
opencode mcp list
opencode mini --agent codebase-research --model "$RESEARCH_MODEL"
```

### 5) ⏱️ Compare validated results

Choose the simplest approach that passes your criteria.

1. **Validate**: score the first answer's findings, exceptions, source support, and false or unsupported extras. Time review and corrections separately. Use the same criteria and constraints for each approach.
2. **Measure**: capture [`opencode run --format json`](https://opencode.ai/v2/docs/cli/commands/#run) calls; [`opencode session export SESSION_ID`](https://opencode.ai/v2/docs/cli/commands/#session) gives session traces and usage. Claude records [`/usage`](https://code.claude.com/docs/en/costs#using-the-usage-command).
3. **Repeat**: more questions; separate setup and indexing, first and repeated queries, and review. Count warmup in first-answer time. Enforce wall-clock deadlines; flag sleep and API retries. Record retrieval charges; mark unknown cost as `N/A`.

| Approach / model / methods | Validated / expected findings | False / unsupported claims | Research / review | Setup / indexing | Cost / usage |
| --- | --- | --- | --- | --- | --- |
| Baseline | Record | Record | Record | Record | Record |
| Alternative | Record | Record | Record | Record | Record |

**Source conflicts**: implemented behavior → code/tests at revision; deployed behavior → runtime configuration too. Report conflicting documentation.

#### Linux validation key

Evaluator only: keep this key outside the agent's prompt and corpus.

| Path, without races | B | R |
| --- | --- | --- |
| safe/new | Creates U/safe/new | Creates U/safe/new |
| rel/new | Creates U/safe/new | Creates U/safe/new |
| /safe/new | EXDEV | Creates U/safe/new |
| ../safe/new | EXDEV | Creates U/safe/new |
| abs/new | EXDEV | Creates U/safe/new |
| final | EEXIST | EEXIST |
| mnt/new | EXDEV | EXDEV |
| proc/self/fd/N/new | EXDEV at mount | EXDEV at mount |

Check [path resolution](https://github.com/torvalds/linux/blob/v6.12/fs/namei.c#L1966), [exclusive open](https://github.com/torvalds/linux/blob/v6.12/fs/namei.c#L3730), and [selftests](https://github.com/torvalds/linux/blob/v6.12/tools/testing/selftests/openat2/resolve_test.c#L136).

- **Flags**: BENEATH + IN_ROOT → EINVAL; O_CREAT + RESOLVE_CACHED → EAGAIN before lookup. [build_open_flags](https://github.com/torvalds/linux/blob/v6.12/fs/open.c#L1215)
- **Variants**: no NO_XDEV → outside bind target; proc magic-link → ELOOP. No O_EXCL on final → creates U/safe/missing. [mounts](https://github.com/torvalds/linux/blob/v6.12/fs/namei.c#L1552), [symlink handling](https://docs.kernel.org/6.12/filesystems/path-lookup.html#following-the-symlink-in-the-final-component)
- **Creation**: `do_open` skips `complete_walk` after `FMODE_CREATED`. A resolved directory moved outside U can receive the new file. [Creation branch](https://github.com/torvalds/linux/blob/v6.12/fs/namei.c#L3739)
- **Writes**: the fd retains the file; `vfs_write` does not reapply P. [Write path](https://github.com/torvalds/linux/blob/v6.12/fs/read_write.c#L663)
- **Races**: internal ECHILD/ESTALE retries differ from userspace EAGAIN. No fixed errno for every race; resolution does not freeze topology. Bound retries without dropping confinement flags. [do_filp_open](https://github.com/torvalds/linux/blob/v6.12/fs/namei.c#L3952), [complete_walk](https://github.com/torvalds/linux/blob/v6.12/fs/namei.c#L883), [locking](https://docs.kernel.org/6.12/filesystems/path-lookup.html#rename-lock)

## Verify

- [ ] **Answer validated**: findings, exceptions, uncertainties.
- [ ] **Evidence checked**: selected tool used; precise sources, correct revision.
- [ ] **Effort recorded**: review time, setup, cost if available.

**Evidence**: official docs, CLI calls, and v6.12 sources checked; links and tool versions rechecked. The original Linux benchmark traces are not public, so this recipe claims no measured savings.
