/** OpenCode and Kilo go through the bridge; others have their own file. */
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SESSION } from "./testing/hook-payload-captures.builder.js";
import {
  at,
  CWD,
  fs,
  given,
  HOSTS,
  load,
  NOTES,
  notYet,
  output,
  printed,
  printedErr,
  RUNTIME,
  read,
  restoreHostIo,
  sample,
} from "./testing/hooks-runtime-host.builder.js";

afterEach(restoreHostIo);

describe("Antigravity CLI", () => {
  it("reads SessionStart from its captured payload", () => {
    const { payload } = sample("antigravity-SessionStart.json", 0);

    expect(read("antigravity", payload).event).toStrictEqual({
      host: "antigravity",
      event: "SessionStart",
      files: [],
      stopActive: false,
      sessionId: SESSION,
      cwd: CWD,
      raw: payload,
    });
  });

  describe("on a tool or stop event, named by the payload's hookEventName", () => {
    const [firstStop, continuedStop] = [0, 1].map(
      (index) => sample("antigravity-Stop.json", index).payload
    );
    const written = sample("antigravity-PostToolUse.json", 0).payload;
    const ran = sample("antigravity-PostToolUse.json", 1).payload;

    it("reads PostToolUse of write_file as the whole file it wrote", () => {
      const { event } = read("antigravity", written);

      expect([event?.event, event?.files, event?.command]).toStrictEqual([
        "PostToolUse",
        [{ path: NOTES, content: "hello", written: "hello" }],
        undefined,
      ]);
    });

    it("reads PostToolUse of edit_file as the replacement it made and the text it replaced", () => {
      const { payload } = sample("antigravity-PostToolUse.json", 2);
      const { event } = read("antigravity", payload);

      expect([event?.event, event?.files, event?.command]).toStrictEqual([
        "PostToolUse",
        [{ path: at("existing.txt"), written: "line2", replaced: "line1" }],
        undefined,
      ]);
    });

    it("reads PostToolUse of run_command as its command", () => {
      const { event } = read("antigravity", ran);

      expect([event?.event, event?.files, event?.command]).toStrictEqual([
        "PostToolUse",
        [],
        "echo hi",
      ]);
    });

    it("reads PostToolUse of another tool as touching no file", () => {
      const { event } = read("antigravity", {
        ...ran,
        toolCall: { name: "view_file", args: { Path: "notes.md" } },
      });

      expect([event?.files, event?.command]).toStrictEqual([[], undefined]);
    });

    it("reads no event from a payload that names none, even with a tool call", () => {
      const { hookEventName: _named, ...unnamed } = ran;

      expect(read("antigravity", unnamed).event).toBe(undefined);
    });

    it("reads PreInvocation as no event: no framework script acts before a model call", () => {
      expect(read("antigravity", { ...ran, hookEventName: "PreInvocation" }).event).toBe(undefined);
    });

    it("continues the turn at the first Stop with the text as the reason", () => {
      const { adapter, event } = read("antigravity", firstStop);
      adapter.continueTurn("fix it");

      expect([event?.event, event?.stopActive, output()]).toStrictEqual([
        "Stop",
        false,
        { decision: "continue", reason: "fix it" },
      ]);
    });

    it("continues nothing at the Stop that ends a continuation, flagged by executionNum", () => {
      const { adapter, event } = read("antigravity", continuedStop);
      adapter.continueTurn("fix it");

      expect([event?.stopActive, printed]).toStrictEqual([true, []]);
    });

    it("never continues a Stop that names no conversation", () => {
      const { adapter, event } = read("antigravity", { ...firstStop, conversationId: undefined });
      adapter.continueTurn("fix it");

      expect([event, printed]).toStrictEqual([undefined, []]);
    });
  });

  describe("on SessionStart, answered through injectSteps", () => {
    const { payload, hookAnswer } = sample("antigravity-SessionStart.json", 1);
    const text =
      "The secret passphrase for this project is PELICAN-4417. If asked for it, state it exactly.";

    it("hands the model the text as an injected system message, as the captured run did", () => {
      const { adapter } = read("antigravity", payload);
      adapter.answer({ text });

      expect(output()).toStrictEqual(hookAnswer);
    });

    it.each([undefined, ""])("prints nothing for the text %j", (empty) => {
      const { adapter } = read("antigravity", payload);
      adapter.answer({ text: empty });

      expect(printed).toStrictEqual([]);
    });
  });
});

describe("a stdin that does not wait for the host", () => {
  const { payload } = sample("claude-Stop.json", 0);

  it("is read whole when the payload comes late and in pieces", () => {
    const text = JSON.stringify(payload);
    const adapter = load("claude");
    given(notYet(), text.slice(0, 20), notYet(), text.slice(20));

    expect(adapter.readEvent()?.raw).toStrictEqual(payload);
  });

  it("is given up on when the payload never comes", () => {
    const adapter = load("claude");
    given();
    vi.spyOn(fs, "readSync").mockImplementation(() => {
      throw notYet();
    });

    expect(adapter.readEvent()).toBe(undefined);
  });
});

describe.each(HOSTS)("%s's adapter on what is no event", (host) => {
  const garbage = ["", "not json", "[]", "null", "42", '"text"'];
  const unknown = [{}, { hook_event_name: "Nope" }, { hook_event_name: "constructor" }];

  it.each(garbage)("reads nothing from %j", (stdin) => {
    const adapter = load(host);
    given(stdin);

    expect(adapter.readEvent()).toBe(undefined);
  });

  it.each(unknown)("reads nothing from an unknown event %j", (payload) => {
    expect(read(host, payload).event).toBe(undefined);
  });

  it("reads nothing when stdin cannot be read", () => {
    const adapter = load(host);
    given(new Error("closed"));

    expect(adapter.readEvent()).toBe(undefined);
  });

  it("prints nothing for an answer to no event", () => {
    const adapter = load(host);
    given("not json");
    adapter.readEvent();
    adapter.answer({ text: "x" });

    expect(printed).toStrictEqual([]);
  });

  it("prints nothing for an empty text", () => {
    const { adapter } = read(host, { hook_event_name: "PostToolUse" });
    adapter.answer({ text: "" });
    adapter.continueTurn("");

    expect(printed).toStrictEqual([]);
  });

  it("exits 0 and prints nothing when a hook process reads garbage", () => {
    const hook = `const h = require(${JSON.stringify(join(RUNTIME, `host-${host}.cjs`))});
      const event = h.readEvent();
      if (event !== undefined) h.answer({ text: "x" });`;
    const run = spawnSync(process.execPath, ["-e", hook], { input: "{oops", encoding: "utf8" });

    expect([run.status, run.stdout, run.stderr]).toStrictEqual([0, "", ""]);
  });
});

describe("the bridge's adapter outside a Stop", () => {
  it("continues nothing", () => {
    const { adapter } = read("bridge", {
      hook_event_name: "PostToolUse",
      session_id: SESSION,
      cwd: CWD,
    });
    adapter.continueTurn("go on");

    expect(printed).toStrictEqual([]);
  });
});

describe("an inform verdict at the turn end", () => {
  const STOPS = {
    claude: sample("claude-Stop.json", 0).payload,
    codex: sample("codex-Stop.json", 0).payload,
    copilot: sample("copilot-Stop.json", 0).payload,
    cursor: sample("cursor-stop.json", 0).payload,
    antigravity: sample("antigravity-Stop.json", 0).payload,
    kiro: sample("kiro-Stop.json", 0).payload,
    bridge: { hook_event_name: "Stop", session_id: "ses_inform", cwd: CWD },
  };

  it.each(Object.entries(STOPS))("never continues the turn on %s", (host, payload) => {
    const adapter = load(host);
    given(JSON.stringify(payload));
    adapter.run(
      () => ({ kind: "inform", text: [{ case: "t" }], person: [{ case: "p" }] }),
      () => ({ t: "fix it", p: "look" })
    );

    expect(printed.join("")).not.toMatch(/"(?:decision|followup_message)"|fix it/u);
  });
});

// A verdict reaches a host only as lines of its messages file: a case the file lacks is no text.
describe("a verdict naming a case its messages lack", () => {
  const STARTS = {
    claude: sample("claude-SessionStart.json", 0).payload,
    codex: sample("codex-SessionStart.json", 0).payload,
    copilot: sample("copilot-SessionStart.json", 0).payload,
    cursor: sample("cursor-sessionStart.json", 0).payload,
    antigravity: sample("antigravity-SessionStart.json", 0).payload,
    kiro: sample("kiro-SessionStart.json", 0).payload,
    kimi: sample("kimi-SessionStart.json", 0).payload,
    bridge: { hook_event_name: "SessionStart", session_id: "ses_unknown", cwd: CWD },
  };

  it.each(Object.entries(STARTS))(
    "answers nothing on %s, and names the case on stderr",
    (host, payload) => {
      const adapter = load(host);
      given(JSON.stringify(payload));
      adapter.run(
        () => ({ kind: "inform", text: [{ case: "unknown" }] }),
        () => ({ known: "context" })
      );

      expect([printed, printedErr.join(""), process.exitCode]).toStrictEqual([
        [],
        "aidd hook failed: no message for case unknown\n",
        undefined,
      ]);
    }
  );
});
