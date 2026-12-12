/** Through the real bridge into a hook that speaks only the neutral interface. */

import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BridgedHostId } from "./testing/bridged-hosts.builder.js";
import { hooksOf, jsonLines } from "./testing/bridged-hosts.builder.js";
import { capturedSample, captureFile } from "./testing/hook-payload-captures.builder.js";
import {
  bridgeOf,
  capturedPayloads,
  cleanWorkspaces,
  RECORD,
  type Recorded,
  recorded,
  start,
  toolCall,
  type Workspace,
  workspace,
} from "./testing/hooks-runtime-bridges.builder.js";
import { setupV2, V2_HOST } from "./testing/opencode-v2-host.builder.js";

afterEach(cleanWorkspaces);

interface Before {
  readonly call: { readonly tool: string };
  readonly output: { readonly args: { readonly command?: string } };
}

type BeforeTool = (
  ws: Workspace,
  tool: "write" | "shell"
) => Promise<{ readonly command?: string }>;

/** OpenCode 1 and Kilo call `tool.execute.before` with the call and its arguments. */
const onPluginHook =
  (host: BridgedHostId): BeforeTool =>
  async (ws, tool) => {
    const named = tool === "shell" ? "bash" : tool;
    const calls = await capturedPayloads<Before>(host, "tool.execute.before", ws.project);
    const found = calls.find((payload) => payload.call.tool === named);
    if (found === undefined) throw new Error(`no captured ${named} call`);
    const { plugin } = await start(ws, { directory: ws.project });
    await plugin["tool.execute.before"](found.call, found.output);
    return found.output.args;
  };

/** OpenCode 2 calls its own `execute.before`, which the bridge's setup maps. */
const onSetupHook: BeforeTool = async (ws, tool) => {
  const found = capturedSample<{ tool: string; input: { command?: string } }>(
    captureFile(V2_HOST, "execute.before"),
    (sample) => sample.run === "log" && sample.payload.tool === tool,
    `${tool} call`,
    ws.project
  ).payload;
  const { call } = await setupV2(ws);
  await call("tool.execute.before", found);
  return found.input;
};

const HOSTS = [
  { name: "OpenCode 1", host: "opencode", callTool: onPluginHook("opencode"), file: "notes.md" },
  { name: "Kilo", host: "kilo", callTool: onPluginHook("kilo"), file: "notes.md" },
  { name: "OpenCode 2", host: "opencode", callTool: onSetupHook, file: "a.md" },
] as const;

describe.each(HOSTS)(
  "$name before a tool, through the shared adapter",
  ({ host, callTool, file }) => {
    const bridged = () => workspace(host, bridgeOf(host, hooksOf("PreToolUse", RECORD)));

    it("refuses the call about to run with the reason the hook gave", async () => {
      const ws = await bridged();
      vi.stubEnv("AIDD_REFUSE", "locked");

      await expect(callTool(ws, "write")).rejects.toThrow(/^locked$/);
    });

    it("reads the write about to land as the path it will write, and no text", async () => {
      const ws = await bridged();
      await callTool(ws, "write");

      expect((await recorded(ws, 1)).map((call) => [call.event, call.files])).toStrictEqual([
        ["PreToolUse", [{ path: join(ws.project, file) }]],
      ]);
    });

    it("reads a shell call as its command and no file", async () => {
      const ws = await bridged();
      const { command } = await callTool(ws, "shell");

      expect(
        (await recorded(ws, 1)).map((call) => [call.event, call.files, call.command])
      ).toStrictEqual([["PreToolUse", [], command]]);
    });
  }
);

describe("the shared adapter, through Kilo's bridge, off the moment before a tool", () => {
  it("refuses nothing after a tool: the hook's answer reaches the model instead", async () => {
    const ws = await workspace("kilo", bridgeOf("kilo", hooksOf("PostToolUse", RECORD)));
    vi.stubEnv("AIDD_REFUSE", "locked");
    vi.stubEnv("AIDD_LEVEL", "1");
    const write = await toolCall("kilo", 0, ws.project);
    const answered = write.output.output;
    const { plugin } = await start(ws, { directory: ws.project });
    await plugin["tool.execute.after"](write.call, write.output);

    expect(write.output.output).toBe(`${answered}\n\nfinding`);
  });

  it("refuses nothing without a reason", async () => {
    const ws = await workspace("kilo", bridgeOf("kilo", hooksOf("PreToolUse", RECORD)));
    vi.stubEnv("AIDD_REFUSE", "");

    await expect(onPluginHook("kilo")(ws, "write")).resolves.toBeDefined();
  });
});

/** A group whose shell hook names Claude Code's `if` permission rule. */
const gatedShell = (rule: string) =>
  JSON.stringify({
    hooks: {
      PreToolUse: [
        { matcher: "Bash|bash", hooks: [{ type: "command", command: RECORD, if: rule }] },
      ],
    },
  });

/** OpenCode 1 and Kilo, before a captured shell call rewritten to run `command`. */
const beforeShell = async (host: BridgedHostId, ws: Workspace, command: string) => {
  const calls = await capturedPayloads<Before>(host, "tool.execute.before", ws.project);
  const found = calls.find((payload) => payload.call.tool === "bash");
  if (found === undefined) throw new Error("no captured bash call");
  const { plugin } = await start(ws, { directory: ws.project });
  await plugin["tool.execute.before"](found.call, {
    ...found.output,
    args: { ...found.output.args, command },
  });
};

describe.each(["opencode", "kilo"] as const)(
  "%s before a shell call, under an `if` rule",
  (host) => {
    it("starts no hook for a command the rule does not match", async () => {
      const ws = await workspace(host, bridgeOf(host, gatedShell("Bash(*flow-state.cjs*)")));
      await beforeShell(host, ws, "npm test");

      expect(await jsonLines<Recorded>(ws.record)).toStrictEqual([]);
    });

    it("starts the hook once for a command the rule matches", async () => {
      const ws = await workspace(host, bridgeOf(host, gatedShell("Bash(*flow-state.cjs*)")));
      const route = 'node "/p/scripts/flow-state.cjs" "t" route approved';
      await beforeShell(host, ws, route);

      expect((await recorded(ws, 1)).map((call) => call.command)).toStrictEqual([route]);
    });

    it("starts no hook when the rule names another tool", async () => {
      const ws = await workspace(host, bridgeOf(host, gatedShell("Edit(*)")));
      await beforeShell(host, ws, "npm test");

      expect(await jsonLines<Recorded>(ws.record)).toStrictEqual([]);
    });
  }
);
