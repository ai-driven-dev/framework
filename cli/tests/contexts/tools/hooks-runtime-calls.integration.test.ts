/** The skills a tool call loaded and the agents it spawned, read from each host's captured payloads. */
import { afterEach, describe, expect, it } from "vitest";
import { CWD, read, restoreHostIo, sample, samples } from "./testing/hooks-runtime-host.builder.js";

afterEach(restoreHostIo);

/** The sample `back` places from the end of a capture file: skill and spawn samples are appended there. */
const fromEnd = (file: string, back: number) => sample(file, samples(file).length - back).payload;

/** A captured value read as an object, so a fixture of the wrong shape fails by name. */
function objectOf(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new Error("fixture value is not an object");
  return Object.fromEntries(Object.entries(value));
}

/** A bridged tool call as the bridge relays it to a script (bridge-relay-source.ts). */
function relayed(file: string, back: number) {
  const call = objectOf(objectOf(fromEnd(file, back)).call);
  return { hook_event_name: "PostToolUse", cwd: CWD, tool_name: call.tool, tool_input: call.args };
}

/** One hook process per read: the spied stdin is put back after each. */
const callsOf = (host: string, payload: unknown) => {
  const { event } = read(host, payload);
  restoreHostIo();
  return { calls: event?.calls, callKinds: event?.callKinds };
};

const BOTH = ["skill", "agent"];
/** A spawn of the host's own subagent: marked, so no name a user gives an agent stands for it. */
const DEFAULT_SPAWN = { kind: "agent", id: "", fallback: true };

describe("capability calls", () => {
  it("Claude Code: a Skill call is its skill, an Agent spawn its type without the plugin", () => {
    expect(callsOf("claude", fromEnd("claude-PostToolUse.json", 3))).toStrictEqual({
      calls: [{ kind: "skill", id: "aidd-dev:05-review" }],
      callKinds: BOTH,
    });
    expect(callsOf("claude", fromEnd("claude-PostToolUse.json", 2))).toStrictEqual({
      calls: [{ kind: "agent", id: "reviewer" }],
      callKinds: BOTH,
    });
  });

  it("Claude Code: a call inside a subagent counts, its own calls reaching the hook", () => {
    expect(callsOf("claude", fromEnd("claude-PostToolUse.json", 1))).toStrictEqual({
      calls: [{ kind: "skill", id: "aidd-vcs:01-commit" }],
      callKinds: BOTH,
    });
  });

  it("Claude Code: an Agent spawn naming no type is the host's default subagent (derived from the captured spawn)", () => {
    const payload = objectOf(fromEnd("claude-PostToolUse.json", 2));
    const { subagent_type: _dropped, ...input } = objectOf(payload.tool_input);
    const spawned = (subagent: unknown) =>
      callsOf("claude", { ...payload, tool_input: { ...input, subagent_type: subagent } }).calls;
    expect(callsOf("claude", { ...payload, tool_input: input }).calls).toStrictEqual([
      DEFAULT_SPAWN,
    ]);
    expect(spawned("general-purpose")).toStrictEqual([DEFAULT_SPAWN]);
    expect(spawned("general")).toStrictEqual([{ kind: "agent", id: "general" }]);
  });

  it("Codex: a shell read of a cached plugin SKILL.md is that skill, a spawn its agent type", () => {
    expect(callsOf("codex", fromEnd("codex-PostToolUse.json", 2)).calls).toStrictEqual([
      { kind: "skill", id: "aidd-dev:05-review" },
    ]);
    expect(callsOf("codex", fromEnd("codex-PostToolUse.json", 1)).calls).toStrictEqual([
      { kind: "agent", id: "aidd-orchestrator-reviewer" },
    ]);
    const spawn = objectOf(fromEnd("codex-PostToolUse.json", 1));
    const typed = {
      ...spawn,
      tool_input: { ...objectOf(spawn.tool_input), agent_type: "default" },
    };
    expect(callsOf("codex", typed).calls).toStrictEqual([DEFAULT_SPAWN]);
  });

  it("Codex: a project skill read from a dot folder has no plugin, and a plain shell call loads nothing (derived from the captured read)", () => {
    const payload = objectOf(fromEnd("codex-PostToolUse.json", 2));
    const read = (command: string) =>
      callsOf("codex", { ...payload, tool_input: { command } }).calls;
    expect(
      read("sed -n '1,80p' /Users/user/project/.agents/skills/check-setup/SKILL.md")
    ).toStrictEqual([{ kind: "skill", id: "check-setup" }]);
    expect(
      read(
        "cat plugins/aidd-dev/skills/05-review/SKILL.md plugins/aidd-dev/skills/05-review/SKILL.md"
      )
    ).toStrictEqual([{ kind: "skill", id: "aidd-dev:05-review" }]);
    expect(read("echo hi")).toStrictEqual([]);
  });

  it("Codex: a SKILL.md read through a Windows path is the same skill", () => {
    const payload = objectOf(fromEnd("codex-PostToolUse.json", 2));
    const command = String.raw`Get-Content C:\Users\user\.codex\plugins\cache\aidd\aidd-dev\1.2.0\skills\05-review\SKILL.md`;
    expect(callsOf("codex", { ...payload, tool_input: { command } }).calls).toStrictEqual([
      { kind: "skill", id: "aidd-dev:05-review" },
    ]);
  });

  it("OpenCode and Kilo: the skill tool's name and the task tool's subagent type", () => {
    expect(callsOf("bridge", relayed("opencode-tool.execute.after.json", 2)).calls).toStrictEqual([
      { kind: "skill", id: "aidd-dev:05-review" },
    ]);
    expect(callsOf("bridge", relayed("opencode-tool.execute.after.json", 1)).calls).toStrictEqual([
      DEFAULT_SPAWN,
    ]);
    expect(callsOf("bridge", relayed("kilo-tool.execute.after.json", 2)).calls).toStrictEqual([
      { kind: "skill", id: "probe-skill" },
    ]);
    expect(callsOf("bridge", relayed("kilo-tool.execute.after.json", 1)).calls).toStrictEqual([
      { kind: "agent", id: "probe-reviewer" },
    ]);
  });

  it("Kiro: disclose_context is a skill load, invoke_sub_agent a spawn; it shows spawns only, a subagent's loads never reaching it", () => {
    expect(callsOf("kiro", fromEnd("kiro-PostToolUse.json", 2))).toStrictEqual({
      calls: [{ kind: "skill", id: "probe-skill" }],
      callKinds: ["agent"],
    });
    expect(callsOf("kiro", fromEnd("kiro-PostToolUse.json", 1)).calls).toStrictEqual([
      { kind: "agent", id: "probe-reviewer" },
    ]);
  });

  it("a host with no captured skill or spawn payload shows no call kind, so a run there stays unproven", () => {
    for (const [host, file] of [
      ["copilot", "copilot-PostToolUse.json"],
      ["kimi", "kimi-SessionStart.json"],
    ] as const) {
      expect(callsOf(host, sample(file, 0).payload), host).toStrictEqual({
        calls: undefined,
        callKinds: undefined,
      });
    }
  });

  it("names calls only after a tool ran, and what the host shows before it runs", () => {
    expect(callsOf("claude", sample("claude-PreToolUse.json", 0).payload)).toStrictEqual({
      calls: undefined,
      callKinds: BOTH,
    });
  });

  it("Codex: a subagent's shell read of a SKILL.md reaches the parent's hook as that skill", () => {
    const child = samples("codex-PostToolUse.json").find(
      ({ payload }) => objectOf(payload).agent_id !== undefined
    );
    expect(callsOf("codex", child?.payload)).toStrictEqual({
      calls: [{ kind: "skill", id: "probe-skill" }],
      callKinds: BOTH,
    });
  });
});
