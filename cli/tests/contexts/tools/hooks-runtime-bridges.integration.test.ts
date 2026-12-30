/** The hosts share an adapter and bridge body: held once on Kilo; the host each names, per host. */

import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bridgedHost, command, hooksOf, jsonLines } from "./testing/bridged-hosts.builder.js";
import { SESSION } from "./testing/hook-payload-captures.builder.js";
import {
  ADAPTERS,
  bridgeOf,
  CONTINUED,
  capturedPayloads,
  cleanWorkspaces,
  EDIT,
  PATCH,
  patched,
  RECORD,
  recorded,
  SILENT,
  start,
  startedWith,
  systemTransform,
  toolCall,
  UNSPAWNABLE,
  workspace,
} from "./testing/hooks-runtime-bridges.builder.js";

afterEach(cleanWorkspaces);

describe("the adapter both bridged hosts share", () => {
  it("is one source, read as opencode behind the OpenCode bridge and as kilo behind the Kilo bridge", async () => {
    const opencode = await workspace("opencode", bridgeOf("opencode"));
    const [created] = await capturedPayloads("opencode", "session.created", opencode.project);
    const started = await start(opencode, { directory: opencode.dir });
    await started.plugin.event({ event: created });
    const kilo = await workspace("kilo", bridgeOf("kilo"));
    const [session] = await capturedPayloads("kilo", "session.created", kilo.project);
    const { plugin } = await start(kilo, { directory: kilo.dir });
    await plugin.event({ event: session });

    const unstamped = (adapter: string) => adapter.replace(/^const HOST = .*$/m, "");
    expect(unstamped(ADAPTERS.opencode)).toBe(unstamped(ADAPTERS.kilo));
    expect((await recorded(opencode, 1)).map((call) => call.host)).toStrictEqual(["opencode"]);
    expect((await recorded(kilo, 1)).map((call) => call.host)).toStrictEqual(["kilo"]);
  });
});

describe("the shared adapter, through Kilo's bridge", () => {
  const host = "kilo";
  const failed = (reason: string) =>
    expect.stringMatching(
      new RegExp(
        `^\\[aidd\\] ${bridgedHost(host).label} hook .*record\\.cjs failed: .*${reason}.*refused`
      )
    );

  it("joins several SessionStart answers into one entry, a blank line apart", async () => {
    const { added } = await startedWith(host, hooksOf("SessionStart", RECORD, RECORD));

    expect(added).toStrictEqual(["start note\n\nstart note"]);
  });

  it("leaves a silent script out of the entry, with no separator left behind", async () => {
    const { added } = await startedWith(host, hooksOf("SessionStart", SILENT, RECORD));

    expect(added).toStrictEqual(["start note"]);
  });

  it("adds nothing, and does not throw, when a script cannot be spawned", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { added } = await startedWith(host, hooksOf("SessionStart", UNSPAWNABLE));

    expect(added).toStrictEqual([]);
  });

  it("runs SessionStart once for a session, though the host creates the plugin again", async () => {
    const ws = await workspace(host, bridgeOf(host));
    const [created] = await capturedPayloads(host, "session.created", ws.project);
    const first = await start(ws, { directory: ws.dir });
    await first.plugin.event({ event: created });
    const again = await start(ws, { directory: ws.dir });
    await again.plugin.event({ event: created });

    expect(await recorded(ws, 1)).toMatchObject([
      { host, event: "SessionStart", sessionId: SESSION, cwd: ws.project },
    ]);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(await recorded(ws, 1)).toHaveLength(1);
  });

  it("reads the first event naming a session as SessionStart, whichever event that is", async () => {
    const ws = await workspace(host, bridgeOf(host));
    const [idle] = await capturedPayloads(host, "session.idle", ws.project);
    const { plugin } = await start(ws, { directory: ws.project });
    await plugin.event({ event: idle });

    expect((await recorded(ws, 2)).map((call) => call.event).sort()).toStrictEqual([
      "SessionStart",
      "Stop",
    ]);
  });

  it("adds nothing to the system prompt when SessionStart answers nothing", async () => {
    const ws = await workspace(host, bridgeOf(host));
    const [created] = await capturedPayloads(host, "session.created", ws.project);
    const { input, output } = await systemTransform(host, ws.project);
    const before = [...output.system];
    const { plugin } = await start(ws, { directory: ws.dir });
    await plugin.event({ event: created });
    await plugin["experimental.chat.system.transform"](input, output);

    expect(output.system).toStrictEqual(before);
  });

  it("leaves another session's system prompt alone", async () => {
    const ws = await workspace(host, bridgeOf(host));
    vi.stubEnv("AIDD_START", "answer");
    const [created] = await capturedPayloads(host, "session.created", ws.project);
    const { input, output } = await systemTransform(host, ws.project);
    const before = [...output.system];
    const { plugin } = await start(ws, { directory: ws.dir });
    await plugin.event({ event: created });
    await plugin["experimental.chat.system.transform"]({ ...input, sessionID: "another" }, output);

    expect(output.system).toStrictEqual(before);
  });

  it("reads a write as its file and content", async () => {
    const ws = await workspace(host, bridgeOf(host));
    const write = await toolCall(host, 0, ws.project);
    const { content } = write.call.args;
    const { plugin } = await start(ws, { directory: ws.project });
    await plugin["tool.execute.after"](write.call, write.output);

    expect((await recorded(ws, 1))[0]).toMatchObject({
      event: "PostToolUse",
      files: [{ path: join(ws.project, "notes.md"), content, written: content }],
      sessionId: SESSION,
    });
  });

  it("reads a shell call as its command", async () => {
    const ws = await workspace(host, bridgeOf(host));
    const shell = await toolCall(host, 1, ws.project);
    const { plugin } = await start(ws, { directory: ws.project });
    await plugin["tool.execute.after"](shell.call, shell.output);

    expect((await recorded(ws, 1))[0]).toMatchObject({ files: [], command: "echo hi" });
  });

  it("reads an edit as its file, with what it wrote and what it replaced", async () => {
    const ws = await workspace(host, bridgeOf(host));
    const edit = await toolCall(host, EDIT, ws.project);
    const { plugin } = await start(ws, { directory: ws.project });
    await plugin["tool.execute.after"](edit.call, edit.output);

    expect((await recorded(ws, 1))[0]?.files).toStrictEqual([
      { path: join(ws.project, "notes.md"), written: "hello world", replaced: "hello" },
    ]);
  });

  it("reads an apply_patch as one event listing every file it touched, through an Edit matcher", async () => {
    const ws = await workspace(host, bridgeOf(host));
    const patch = await toolCall(host, PATCH, ws.project);
    const { plugin } = await start(ws, { directory: ws.project });
    await plugin["tool.execute.after"](patch.call, patch.output);

    expect((await recorded(ws, 1))[0]).toMatchObject({
      event: "PostToolUse",
      files: patched(ws.project),
      sessionId: SESSION,
    });
  });

  it("ends the turn on an answer that only informs at Stop", async () => {
    const ws = await workspace(host, bridgeOf(host));
    vi.stubEnv("AIDD_STOP", "answer");
    const [idle] = await capturedPayloads(host, "session.idle", ws.project);
    const { plugin, prompts } = await start(ws, { directory: ws.project });
    await plugin.event({ event: idle });

    expect(prompts).toStrictEqual([]);
  });

  it("reads the Stop after a continued one as a continuation, and continues the turn once", async () => {
    const ws = await workspace(host, bridgeOf(host));
    const [, first, second] = await capturedPayloads(host, "session.idle", ws.project);
    const { plugin, prompts } = await start(ws, { directory: ws.project });
    await plugin.event({ event: first });
    await plugin.event({ event: second });

    expect(
      (await recorded(ws, 3)).filter((call) => call.event === "Stop").map((call) => call.stopActive)
    ).toStrictEqual([false, true]);
    expect(prompts).toStrictEqual(CONTINUED);
  });

  it("reports a follow-up the host refused, without throwing into it", async () => {
    const ws = await workspace(host, bridgeOf(host));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const [idle] = await capturedPayloads(host, "session.idle", ws.project);
    const { plugin } = await start(ws, { directory: ws.project }, new Error("refused"));
    await plugin.event({ event: idle });

    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith(failed("follow-up")));
  });

  it("informs the tool's result of a finding, and queues no prompt", async () => {
    const ws = await workspace(host, bridgeOf(host));
    const write = await toolCall(host, 0, ws.project);
    const { plugin, prompts } = await start(ws, { directory: ws.project });
    await plugin["tool.execute.after"](write.call, write.output);

    expect(prompts).toStrictEqual([]);
    expect(write.output.output).toBe("Wrote file successfully.\n\nfinding");
  });
});

// The host awaits each plugin's hook in turn: a tool's PostToolUse scripts of every bridge start at
// once, each bridge still adding its own answers when the host reaches it.
describe("several bridges in one host process", () => {
  const host = "opencode";
  // Holds long enough that two run one after the other only if nothing starts them together.
  const SLOW = `const fs = require("node:fs");
const [log, name] = process.argv.slice(2);
fs.appendFileSync(log, JSON.stringify({ name, at: "start", time: Date.now() }) + "\\n");
Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400);
fs.appendFileSync(log, JSON.stringify({ name, at: "end", time: Date.now() }) + "\\n");
process.stdout.write(JSON.stringify({ additionalContext: name }));`;

  async function slowBridge(log: string, name: string) {
    const hooksJson = JSON.stringify({
      hooks: { PostToolUse: [{ matcher: "Write", ...command(`slow.cjs ${log} ${name}`) }] },
    });
    const ws = await workspace(host, bridgeOf(host, hooksJson), { "slow.cjs": SLOW });
    return (await start(ws, { directory: ws.project })).plugin;
  }

  it("runs every bridge's PostToolUse scripts together, each answer added once, in the host's order", async () => {
    const ws = await workspace(host, bridgeOf(host));
    const log = join(ws.dir, "slow.jsonl");
    const plugins = [await slowBridge(log, "first"), await slowBridge(log, "second")];
    const write = await toolCall(host, 0, ws.project);
    for (const plugin of plugins) await plugin["tool.execute.after"](write.call, write.output);

    const runs = await jsonLines<{ name: string; at: string; time: number }>(log);
    const time = (name: string, at: string) =>
      runs.find((run) => run.name === name && run.at === at)?.time ?? Number.NaN;
    expect(
      runs
        .filter((run) => run.at === "start")
        .map((run) => run.name)
        .sort()
    ).toStrictEqual(["first", "second"]);
    expect(time("second", "start")).toBeLessThan(time("first", "end"));
    expect(write.output.output).toBe("Wrote file successfully.\n\nfirst\n\nsecond");
  });

  it("runs only its own scripts for a call the host names no id for", async () => {
    const ws = await workspace(host, bridgeOf(host));
    const log = join(ws.dir, "slow.jsonl");
    const [first, second] = [await slowBridge(log, "first"), await slowBridge(log, "second")];
    const write = await toolCall(host, 0, ws.project);
    const call = { ...write.call, callID: undefined };
    await first["tool.execute.after"](call, write.output);
    await second["tool.execute.after"](call, write.output);

    const runs = await jsonLines<{ name: string; at: string; time: number }>(log);
    expect(runs.map((run) => `${run.name} ${run.at}`)).toStrictEqual([
      "first start",
      "first end",
      "second start",
      "second end",
    ]);
    expect(write.output.output).toBe("Wrote file successfully.\n\nfirst\n\nsecond");
  });
});
