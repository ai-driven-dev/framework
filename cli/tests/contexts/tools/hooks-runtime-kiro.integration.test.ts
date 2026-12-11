/** SessionStart output reaches the model as printed; PostToolUse output was never seen to. */
import { copyFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { removeTreeSync } from "../../shared/testing/remove-tree.builder.js";
import {
  at,
  CWD,
  given,
  loadAt,
  output,
  printed,
  RUNTIME,
  read,
  restoreHostIo,
  sample,
  samples,
} from "./testing/hooks-runtime-host.builder.js";

afterEach(restoreHostIo);

// A continued Stop leaves a marker in the temp folder: each test gets its own.
let temp: string;
let tmpdirBefore: string | undefined;

beforeEach(() => {
  temp = mkdtempSync(join(tmpdir(), "aidd-kiro-continued-"));
  tmpdirBefore = process.env.TMPDIR;
  process.env.TMPDIR = temp;
});

afterEach(() => {
  if (tmpdirBefore === undefined) delete process.env.TMPDIR;
  else process.env.TMPDIR = tmpdirBefore;
  removeTreeSync(temp);
});

const KIRO_SESSION = "sess_00000000-0000-4000-8000-000000000000";

describe("reading Kiro hook payloads", () => {
  it("reads SessionStart from its captured payload", () => {
    const { payload } = sample("kiro-SessionStart.json", 0);

    expect(read("kiro", payload).event).toStrictEqual({
      host: "kiro",
      event: "SessionStart",
      files: [],
      stopActive: false,
      sessionId: KIRO_SESSION,
      cwd: CWD,
      raw: payload,
    });
  });

  it("reads PostToolUse from its captured payload, the written file with its text", () => {
    const { payload } = sample("kiro-PostToolUse.json", 0);

    expect(read("kiro", payload).event).toStrictEqual({
      host: "kiro",
      event: "PostToolUse",
      files: [{ path: at("hello.txt"), written: "hi" }],
      stopActive: false,
      sessionId: KIRO_SESSION,
      cwd: CWD,
      raw: payload,
    });
  });

  it("lists no file for the read a capture shows", () => {
    const { payload } = sample("kiro-PostToolUse.json", 1);

    expect(read("kiro", payload).event?.files).toStrictEqual([]);
  });

  it("lists the edited file of a captured edit with what it put and what it replaced", () => {
    const { payload } = sample("kiro-PostToolUse.json", 3);

    expect(read("kiro", payload).event?.files).toStrictEqual([
      { path: at("b.txt"), written: "beta", replaced: "alpha" },
    ]);
  });

  it("carries the command of a captured shell call, and no file", () => {
    const { payload } = sample("kiro-PostToolUse.json", 4);
    const { event } = read("kiro", payload);

    expect(event?.command).toBe("echo done");
    expect(event?.files).toStrictEqual([]);
  });

  it("carries no command for a tool that is not the shell", () => {
    const { payload } = sample("kiro-PostToolUse.json", 4);

    expect(read("kiro", { ...payload, tool_name: "read_file" }).event).not.toHaveProperty(
      "command"
    );
  });

  it("lists no file for a write naming no path", () => {
    const { payload } = sample("kiro-PostToolUse.json", 0);

    expect(read("kiro", { ...payload, tool_input: { text: "hi" } }).event?.files).toStrictEqual([]);
  });

  it("lists the path of a write carrying no text, without written text", () => {
    const { payload } = sample("kiro-PostToolUse.json", 0);

    expect(
      read("kiro", { ...payload, tool_input: { path: "hello.txt" } }).event?.files
    ).toStrictEqual([{ path: at("hello.txt") }]);
  });

  it("reads Stop from its captured payload", () => {
    const { payload } = sample("kiro-Stop.json", 0);

    expect(read("kiro", payload).event).toStrictEqual({
      host: "kiro",
      event: "Stop",
      files: [],
      stopActive: false,
      sessionId: KIRO_SESSION,
      cwd: CWD,
      raw: payload,
    });
  });

  it.each(["kiro-UserPromptSubmit.json", "kiro-SubagentStop.json"])(
    "reads no event from the captured %s: no framework script reads it",
    (file) => {
      for (const { payload } of samples(file)) {
        expect(read("kiro", payload).event).toBe(undefined);
      }
    }
  );

  it("reads no event from any other event name", () => {
    const { payload } = sample("kiro-SessionStart.json", 0);

    expect(read("kiro", { ...payload, hook_event_name: "PreCompact" }).event).toBe(undefined);
  });
});

describe("answering through Kiro", () => {
  it("matches what the captured run printed", () => {
    const run = sample("kiro-SessionStart.json", 1);
    const { adapter } = read("kiro", run.payload);
    adapter.answer({ level: 2, text: String(run.hookAnswer) });

    expect(printed.join("").trim()).toBe(run.hookAnswer);
  });

  it("continues the turn with the block decision the captured run printed", () => {
    const { payload, hookAnswer } = sample("kiro-Stop.json", 1);
    const { adapter } = read("kiro", payload);
    adapter.continueTurn(String(hookAnswer?.reason));

    expect(output()).toStrictEqual(hookAnswer);
  });

  it("continues the turn for any answer at Stop", () => {
    const { adapter } = read("kiro", sample("kiro-Stop.json", 0).payload);
    adapter.answer({ level: 1, text: "go on" });

    expect(output()).toStrictEqual({ decision: "block", reason: "go on" });
  });

  it("prints nothing after a write: output there was never seen reaching the model", () => {
    const { adapter } = read("kiro", sample("kiro-PostToolUse.json", 0).payload);
    adapter.answer({ level: 2, text: "fix it" });

    expect(printed).toStrictEqual([]);
  });

  it("prints nothing for an empty text, and continues no turn", () => {
    const { adapter } = read("kiro", sample("kiro-SessionStart.json", 0).payload);
    adapter.answer({ level: 1, text: "" });
    adapter.continueTurn("go on");

    expect(printed).toStrictEqual([]);
  });

  it("continues no turn with an empty text at Stop", () => {
    const { adapter } = read("kiro", sample("kiro-Stop.json", 0).payload);
    adapter.continueTurn("");

    expect(printed).toStrictEqual([]);
  });
});

describe("ending a Kiro turn the framework continued", () => {
  const stop = sample("kiro-Stop.json", 0).payload;

  /** One Stop of the session through the adapter at `file`, a hook asking to go on: what it printed. */
  function endTurn(file = join(RUNTIME, "host-kiro.cjs")): string[] {
    const adapter = loadAt(file);
    printed.length = 0;
    given(JSON.stringify(stop));
    adapter.run(
      () => ({ kind: "continue", text: [{ case: "go" }] }),
      () => ({ go: "go on" })
    );
    vi.restoreAllMocks();
    return [...printed];
  }

  const BLOCK = `${JSON.stringify({ decision: "block", reason: "go on" })}\n`;

  it("lets the next Stop end: it is the continuation's own, and Kiro names none", () => {
    expect([endTurn(), endTurn(), endTurn()]).toStrictEqual([[BLOCK], [], [BLOCK]]);
  });

  it("continues each installed copy's turn end once, whichever copy answered first", () => {
    const copies = ["a", "b"].map((name) => {
      const file = join(temp, name, "lib", "host.cjs");
      mkdirSync(join(temp, name, "lib"), { recursive: true });
      copyFileSync(join(RUNTIME, "host-kiro.cjs"), file);
      return file;
    });

    expect(copies.map((file) => endTurn(file))).toStrictEqual([[BLOCK], [BLOCK]]);
  });
});
