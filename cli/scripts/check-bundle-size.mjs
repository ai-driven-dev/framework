import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(import.meta.url), "../..");

const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
// The budget makes growth visible rather than walling it off: a raise is deliberate, is
// what a reviewer sees, and leaves at most ~2 % headroom over what was measured.
// The registry of every raise, budget then measurement then what landed:
// 560 KB: 500.8 KB, measurement across five tools.
// 590 KB: 567.7 KB, one person resolved across tools and machines.
// 593 KB: 590.6 KB, the `by_prompt` breakdown.
// 596 KB: 593.8 KB, `by_agent` telling a main thread from a tool that names no agent.
// 598 KB: 595.8 KB, the journal reader on a journal's stated schema, plus the refusal reason.
// 601 KB: 599.0 KB, `aidd ai rules` taking over the rule inventory.
// 557 KB: 545.7 KB, a reset measured against a stale lockfile, remeasured after the merge.
// 567 KB: 555.7 KB, the four telemetry axes and `framework rules`.
// 578 KB: 566.8 KB, OpenCode's hooks bridge.
// 595 KB: 584.55 KB, the marketplace source-conflict guard.
// 610 KB: 597.95 KB, the machine-scope migration and the rollback refusal.
// 625 KB: 612.56 KB, `--scope user` on `setup`, `doctor` and `sync`.
// 641 KB: 628.26 KB, `clean --scope user` and sync's migration of a pre-shared-source project.
// 654 KB: 641.0 KB, the shared-plugin, narrowing, hook and Windows-lookup passes.
// 682 KB: 675.5 KB, canonical per-plugin machine claims, scoped user operations and
// inter-process ownership guards for Cursor, Codex and Copilot (+31.3 KB over next's 644.2).
// 710 KB: 703.8 KB, current native host-source proof and exact hook/MCP/user-file provenance
// guards (+22.0 KB over the first candidate's 681.8); 0.9% measured headroom.
// 722 KB: 714.2 KB, exact native-claim partition, multihost preflight, and symlink boundary
// guards (+10.4 KB over the preceding 703.8 KB); 1.1% measured headroom.
// 734 KB: 725.8 KB, Kilo Code's profile, generated bridge, and runtime smoke support (+9.6 KB
// over next's 716.2 KB); 1.1% measured headroom.
// 653 KB: 639.8 KB, the deterministic token measurement replacing the previous telemetry
// (-86.0 KB under the preceding 725.8 KB); 2.1% measured headroom.
// 667 KB: 653.3 KB, consent as intervals keyed by a clone and a token, closed by ingest and the
// hooks, and measurement starting at `on` (+13.5 KB over the 639.8 KB above, reached across the
// consent rounds; 651.5 KB at the last one); 2.1% measured headroom.
// 751 KB: 750.2 KB, recipe validation moved from Cook's script to the framework CLI after merging next;
// 0.1% measured headroom, with no added runtime dependency.
// 689 KB: 675.2 KB, that recipe validation merged into the deterministic token measurement
// (+21.9 KB over the 653.3 KB above); 2.0% measured headroom.
// 716 KB: 712.9 KB, Antigravity's flat profile rebased on next's 710.8 KB (+2.1 KB);
// 0.4% measured headroom.
// 756 KB: 755.6 KB, patched esbuild 0.28.2 emits TypeScript parameter-property fields
// correctly (+5,008 bytes over 0.27.3); unchanged application and minification settings.
// 695 KB: 680.6 KB, that esbuild merged into the deterministic token measurement (+5.3 KB over
// the 675.3 KB above); 2.1% measured headroom.
// 709 KB: 695.3 KB, telemetry keeping what an ingest measured and could not store, ledger lines
// no reader knows, and a bounded re-read of a call whose consent cannot be read yet
// (+1.3 KB over next's 694.0 KB, after 1.7 KB of savings in telemetry code); 2.0% measured headroom.
// 712 KB: 710.8 KB, a Stop block continuing the turn on OpenCode V1 and Kilo, and V2's
// tool answers reaching the model through its tool hook (+1.8 KB over the 709 KB ceiling);
// 0.2% measured headroom.
// 720 KB: 718.1 KB, Antigravity project hooks and restored provenance after the rebase
// (+5.2 KB over its 712.9 KB skills profile); 0.3% measured headroom.
// 722 KB: 720.2 KB, Antigravity portable agents and direct-local installation
// (+2.1 KB over its 718.1 KB hooks build); 0.3% measured headroom.
// 747 KB: 732.4 KB, the machine-wide install of `setup --global` (+12.2 KB over the 720.2 KB
// above); 2.0% measured headroom.
// 772 KB: 756.0 KB, the seven host adapters shipped as product, inlined as text, Antigravity's
// among them (+23.6 KB over the 732.4 KB above); 2.1% measured headroom.
// 773 KB: 772.2 KB, per-call tool profiles threaded through the framework project checks;
// expected to shrink when the registry free functions are deleted; 0.1% measured headroom.
// 803 KB: 787.0 KB, next integrated during the split, the provider-models feature among it
// (+14.2 KB on next alone); 2.0% measured headroom.
// 805 KB: 803.5 KB, host withdrawal and plugin add split into one command per use case; 0.2% measured headroom.
// 805 KB: 804.4 KB, the translate sinks split, the presentation and composition moves, the trust
// split, the installation commands, the withdrawal steps and the claims built by orchestration; 0.1% measured headroom.
// 806 KB: 805.4 KB, the container that wires the commands with lazy getters; 0.1% measured headroom.
// 807 KB: 806.1 KB, the update, auth and translate commands and the update notice read slices of a
// container; 0.1% measured headroom.
// 809 KB: 808.4 KB, setup, plugin, marketplace and sync read slices of a container; 0.1% measured headroom.
// 808 KB: 807.2 KB, every command wired from the container; 0.1% measured headroom.
// 809 KB: 808.4 KB, the plain-object and error guards that replace type assertions; 0.1% measured headroom.
// 813 KB: 812.6 KB, the kind rollout splitting classes into one use case per file and long parameter lists into named objects; 0.1% measured headroom.
// 821 KB: 820.7 KB, the kind rollout giving services their ports, the presentation output port, one prompter adapter per file, named-object requests, and the error catalog split into one file per owner; 0.04% measured headroom.
// 826 KB: 825.9 KB, the kind rollout giving installation and the controllers one request object, one execute and their checks inside use cases, and the config parts answering the file they write; 0.01% measured headroom.
// 825 KB: 824.5 KB, the kind rollout reading foreign suffixes and the tool list from the registered catalog, and one dual-config error; 0.1% measured headroom.
// 830 KB: 828.7 KB, manifest v9 moving the host registrations and the plugin claims into their own files, with the atomic v8 split at load; 0.2% measured headroom.
// 834 KB: 832.8 KB, the kind rollout splitting every use case over five dependencies by question, and the folders over ten files by responsibility; 0.1% measured headroom.
// 850 KB: 834.1 KB, the kind rollout building every use case in composition and injecting it, so no free function reads a port; one raise for the remaining waves; 1.9% measured headroom.
// 880 KB: 862.8 KB, the fix waves on the rebuilt target (host withdrawal, stale declarations, tool codecs, bounded pruning); the final size pass is closed, since tree-shaking saved only about 4 KB; 2.0% measured headroom.
// 897 KB: 879.2 KB, Kiro and Kimi as target tools, Kiro's SessionStart hooks, the person-only hook channel, the session-start telemetry reminder and the cache refusing an unreadable directory (+16.4 KB over the 862.8 KB above); 2.0% measured headroom.
// 917 KB: 899.1 KB, Antigravity's plugin directories, taking back the hooks an earlier release merged into the project's file, and the build reporting an event the host never fires (+4.2 KB over next's 894.9 KB); 2.0% measured headroom.
// 941 KB: 922.6 KB, Kimi's plugins through its local server and the plugin rules listed in AGENTS.md for Codex and Kimi (+9.0 KB over the 913.6 KB above); 2.0% measured headroom.
// 960 KB: 941.1 KB, the Kimi and Copilot hook channels, Antigravity level-two relay, the 5.8.0 upgrade fixes and Cursor's stop hooks on sessionEnd again (+18.5 KB over the 922.6 KB above); 2.0% measured headroom.
// 734 KB: 718.7 KB, local identifiers mangled with every function and class name kept (-201.7 KB), each host adapter joined from its parts so a shared part ships once (-21.3 KB), and duplicated error, file and plugin-source helpers merged (-0.6 KB), measured after merging next (-222.4 KB under the 941.1 KB above); 2.1% measured headroom.
// 760 KB: 745.1 KB, hosted marketplace publication: the git catalog session, the install proof in an isolated host profile and the publish command (+26.4 KB over the 718.7 KB above, of which the lean-up already removed 0.9 KB); 2.0% measured headroom.
// 776 KB: 760.2 KB, setup registering the hosted catalog with models and switching a host between
// catalogs (+6.3 KB over the branch's 753.9 KB); 2.0% measured headroom.
// 793 KB: 777.0 KB, one shared runtime for the OpenCode and Kilo bridges, each plugin's module its
// table alone (+1.9 KB over next's 775.1 KB); 2.0% measured headroom.
const budgetKB = pkg.bundleBudgetKB ?? 500;
const budgetBytes = budgetKB * 1024;

const { size } = statSync(resolve(root, "dist/cli.js"));
const sizeKB = (size / 1024).toFixed(1);

console.log(`Bundle size: ${sizeKB} KB / budget: ${budgetKB} KB`);

if (size > budgetBytes) {
  console.error(`FAIL: bundle exceeds budget (${sizeKB} KB > ${budgetKB} KB)`);
  process.exit(1);
}

console.log("OK: within budget");
