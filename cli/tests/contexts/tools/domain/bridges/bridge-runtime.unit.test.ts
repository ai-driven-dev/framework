import { describe, expect, it } from "vitest";
import { generateBridgeRuntime } from "../../../../../src/contexts/tools/domain/bridges/bridge-runtime.js";

const runtime = generateBridgeRuntime({ label: "Probe", serverSource: "" });

describe("the runtime every plugin's module imports", () => {
  it("builds the Stop calls once, in the shared builder", () => {
    expect(runtime.match(/hook_event_name: "Stop"/g)).toHaveLength(1);
    expect(runtime).toContain("function stopCallsFor(sessionId, directory) {");
  });
});
