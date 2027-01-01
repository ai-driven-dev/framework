/** OpenCode's own loader and disposal follow-ups; Kilo's has nothing of its own. */

import { setTimeout as delay, setImmediate } from "node:timers/promises";
import { afterEach, describe, expect, it } from "vitest";
import { bridgedHost } from "../../testing/bridged-hosts.builder.js";
import { cleanBridges, open } from "../../testing/event-bridge-host.builder.js";

afterEach(cleanBridges);

describe("the bridge generated with OpenCode's parameters", () => {
  it("hands its server to the loader's own setup, and fires no SessionStart before a session names itself", async () => {
    const { descriptor, of } = await open(bridgedHost("opencode"));

    expect(descriptor.setup?.("ctx")).toEqual({ ctx: "ctx", server: descriptor.server });
    await delay(200);
    expect(await of("record.cjs")).toStrictEqual([]);
  });

  it("waits for the follow-up it sent when the host shuts the plugin down", async () => {
    const { server, emit, delivered } = await open(bridgedHost("opencode"));

    await emit({ type: "session.idle", properties: { sessionID: "s1" } });
    expect(delivered).toStrictEqual([]);
    await server.dispose();

    expect(delivered).toHaveLength(1);
  });

  // Observed on OpenCode 1.19.6: shutting down cancels the turns under way as it disposes.
  it("holds its follow-up back while a shutdown may cancel it, and sends it at once when disposed", async () => {
    const { server, prompts, delivered } = await open(bridgedHost("opencode"));

    void server.event({ event: { type: "session.idle", properties: { sessionID: "s1" } } });
    await delay(50);
    const sent = [prompts.length];
    const disposing = server.dispose();
    await setImmediate();
    sent.push(prompts.length);
    await disposing;

    expect([...sent, delivered.length]).toStrictEqual([0, 1, 1]);
  });

  it("sends its follow-up before the idle hook first yields where the host holds the turn open", async () => {
    const { server, prompts } = await open(
      bridgedHost("opencode"),
      undefined,
      undefined,
      undefined,
      { input: { holdsIdle: true } }
    );

    const idling = server.event({
      event: { type: "session.idle", properties: { sessionID: "s1" } },
    });
    const sentAtOnce = prompts.length;
    await idling;

    expect(sentAtOnce).toBe(1);
  });

  it("ignores an idle session once the host has shut it down", async () => {
    const { server, emit, of } = await open(bridgedHost("opencode"));

    await server.dispose();
    await emit({ type: "session.idle", properties: { sessionID: "s1" } });

    expect(await of("stop.cjs")).toStrictEqual([]);
  });
});
