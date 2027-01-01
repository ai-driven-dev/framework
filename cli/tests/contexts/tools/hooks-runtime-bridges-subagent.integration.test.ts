/** A subagent runs in a child session, and its `task` call returns once it ended. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { command } from "./testing/bridged-hosts.builder.js";
import { SESSION } from "./testing/hook-payload-captures.builder.js";
import {
  bridgeOf,
  capturedPayloads,
  cleanWorkspaces,
  recorded,
  start,
  type Workspace,
  workspace,
} from "./testing/hooks-runtime-bridges.builder.js";

const CHILD = "00000000-0000-4000-8000-000000000001";

const HOOKS_JSON = JSON.stringify({
  hooks: {
    PostToolUse: [{ matcher: "Write", ...command("record.cjs") }],
    Stop: [command("record.cjs")],
    SubagentStop: [command("subagent.cjs")],
  },
});

/** Asks the ending subagent to go on, naming who it was asked about. */
const SUBAGENT = `const host = require("./lib/host.cjs");
const event = host.readEvent();
if (event?.event === "SubagentStop") host.continueTurn("fix " + event.sessionId + " " + event.agentId);
`;

interface TaskCall {
  readonly call: { readonly tool: string };
  readonly output: { output: string };
}

afterEach(cleanWorkspaces);

async function taskCall({ host, project }: Workspace): Promise<TaskCall> {
  const [task] = await capturedPayloads<TaskCall>(host, "tool.execute.after", project, "task");
  if (task === undefined) throw new Error("no captured task call");
  return task;
}

/** `prompt` comes back once the session answered, on both hosts. */
async function withChild(ws: Workspace, answer: () => Promise<unknown> = async () => ({})) {
  const prompts: unknown[] = [];
  const prompt = (request: unknown) => {
    prompts.push(request);
    return answer();
  };
  const { plugin } = await start(ws, { directory: ws.project, session: { prompt } });
  const info = { parentID: SESSION };
  await plugin.event({
    event: { type: "session.created", properties: { sessionID: CHILD, info } },
  });
  return { plugin, prompts };
}

describe.each(["opencode", "kilo"] as const)("a subagent on %s, through its bridge", (host) => {
  const sample = () => workspace(host, bridgeOf(host, HOOKS_JSON), { "subagent.cjs": SUBAGENT });

  it("names a subagent's write by its parent's session and its own", async () => {
    const ws = await sample();
    const { plugin } = await withChild(ws);
    const args = { filePath: "a.md", content: "x" };
    await plugin["tool.execute.after"]({ tool: "write", sessionID: CHILD, args }, { output: "" });

    expect(await recorded(ws, 1)).toMatchObject([
      { event: "PostToolUse", sessionId: SESSION, agentId: CHILD },
    ]);
  });

  it("names no subagent for the main session's own write", async () => {
    const ws = await sample();
    const { plugin } = await withChild(ws);
    const args = { filePath: "a.md", content: "x" };
    await plugin["tool.execute.after"]({ tool: "write", sessionID: SESSION, args }, { output: "" });

    const [own] = await recorded(ws, 1);
    expect([own?.sessionId, own?.agentId]).toStrictEqual([SESSION, undefined]);
  });

  it("sends the ended subagent back in its own session before its parent reads the result", async () => {
    const ws = await sample();
    const { plugin, prompts } = await withChild(ws);
    const { call, output } = await taskCall(ws);
    await plugin["tool.execute.after"](call, output);

    expect(prompts).toStrictEqual([
      {
        path: { id: CHILD },
        body: {
          parts: [
            {
              type: "text",
              text: `fix ${SESSION} ${CHILD}`,
              metadata: { aidd: "stop-follow-up" },
            },
          ],
        },
      },
    ]);
  });

  it("tells the main session's Stop which subagents still run, and no more once they ended", async () => {
    const ws = await sample();
    vi.stubEnv("AIDD_STOP", "person-only");
    const { plugin } = await withChild(ws);
    const idle = (sessionID: string) =>
      plugin.event({ event: { type: "session.idle", properties: { sessionID } } });
    await idle(SESSION);
    await idle(CHILD);
    await idle(SESSION);

    expect((await recorded(ws, 2)).map((stop) => stop.runningAgents)).toStrictEqual([[CHILD], []]);
  });

  it("adds what the subagent answered last to the result its parent reads", async () => {
    const ws = await sample();
    const { call, output } = await taskCall(ws);
    const before = output.output;
    const { plugin } = await withChild(ws, async () => ({
      data: { parts: [{ type: "text", text: "FIXED" }] },
    }));
    await plugin["tool.execute.after"](call, output);

    expect(output.output).toBe(`${before}\n\nFIXED`);
  });

  it("leaves the result as it is when the host refuses the follow-up, and reports it", async () => {
    const ws = await sample();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { plugin } = await withChild(ws, () => Promise.reject(new Error("refused")));
    const { call, output } = await taskCall(ws);
    const before = output.output;
    await plugin["tool.execute.after"](call, output);

    expect(output.output).toBe(before);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/follow-up not delivered.*refused/));
  });
});
