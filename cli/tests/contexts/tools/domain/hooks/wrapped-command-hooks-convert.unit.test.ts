import { describe, expect, it } from "vitest";
import {
  convert,
  type WrappedCommandHooksTarget,
} from "../../../../../src/contexts/tools/domain/hooks/wrapped-command-hooks-convert.js";

const target: WrappedCommandHooksTarget = {
  label: "Host",
  descriptor: {
    flat: { scriptsDir: ".h/hooks/" },
    eventMap: { SessionStart: ["SessionStart"], PostToolUse: ["PostToolUse"] },
    toolNames: new Map([["Write", "put"]]),
  },
};

const post = (matcher: string) =>
  JSON.stringify({
    hooks: { PostToolUse: [{ matcher, hooks: [{ type: "command", command: "run", timeout: 5 }] }] },
  });

describe("converting a plugin's hooks for a host that runs each one wrapped", () => {
  it("groups a tool event's handlers under the host's names of the tools its matcher names", () => {
    const { handlers } = convert(target, { json: post("Write"), plugin: "p" });

    expect(handlers.PostToolUse).toEqual([
      { matcher: "put", hooks: [expect.objectContaining({ type: "command", timeout: 5 })] },
    ]);
  });

  it("skips a group whose matcher names no tool the host has, and says so", () => {
    const { handlers, warnings } = convert(target, { json: post("Delete"), plugin: "p" });

    expect([handlers, warnings.length]).toEqual([{}, 1]);
  });
});
