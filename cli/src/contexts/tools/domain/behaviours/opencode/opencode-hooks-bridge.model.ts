/** Limits: V2 has no toast or promptAsync, never calls V1 dispose; a throw has no reason. */
/** So no message reaches the person, and no script refuses. */
/** Limit: a Code Mode call was not observed reaching a hook. */
/** Limit: a child session's prompt reaches UserPromptSubmit. */

import {
  BRIDGE_NATIVES,
  BRIDGE_RUNTIME_FILE,
  type BridgeHost,
  type BridgeParts,
  hostBridge,
} from "../../bridges/event-bridge.js";

// Plugin names already start with "aidd-", so an "Aidd" prefix would stutter.
const OPENCODE_HOST: BridgeHost = {
  identifierSuffix: "Hooks",
  label: "OpenCode",
  natives: BRIDGE_NATIVES,
  serverSource: `/** The person's message goes to the TUI's toast. Never awaited: the call comes back only once the
 * server is up, and a toast the TUI cannot show is not worth holding a hook for. */
function showToast(client, person) {
  if (!person) return;
  Promise.resolve()
    .then(() => client.tui.showToast({ body: { message: person, variant: "warning" } }))
    .catch(() => {});
}

/** \`opencode run\` shuts down right after its turn ends, 20 ms observed, and cancels the turns under
 * way as it disposes its plugins: a follow-up sent from then on is run.
 * Limit: a shutdown that starts later than this still loses the follow-up.
 * Limit: a prompt the person sends within this wait has Stop judge a turn under way. */
const SHUTDOWN_WAIT_MS = 500;

/** A plugin's OpenCode server, over the hooks its \`pluginBridge\` call made. */
export function opencodeServer(bridgeHooks) {
  return async (input) => {
    // Stop handlings in flight: \`opencode run\` exits once the session is idle, so dispose waits.
    let pending = Promise.resolve();
    // Limit: an event reaching an instance after its dispose was never captured; a disposed
    // instance relays none, so a Stop is never run by two instances at once.
    let disposed = false;
    let shutDown;
    const shuttingDown = new Promise((resolve) => {
      shutDown = resolve;
    });
    const track = (handling) => {
      pending = Promise.all([pending, handling]).then(() => {});
    };
    const hooks = bridgeHooks({
      directory: input.directory,
      client: input.client,
      followUp: "prompt",
      show: (person) => showToast(input.client, person),
      track,
    });
    return {
      ...hooks,
      dispose: async () => {
        disposed = true;
        shutDown();
        // A turn end tracks its follow-ups once handled: the second wait is theirs.
        await pending;
        await pending;
      },
      event: async (payload) => {
        if (disposed) return;
        // OpenCode 2 holds the turn open for its idle hook, and never disposes.
        if (input.holdsIdle || payload.event.type !== "session.idle") return hooks.event(payload);
        const settled = new Promise((resolve) => setTimeout(resolve, SHUTDOWN_WAIT_MS));
        const handling = Promise.race([shuttingDown, settled]).then(() => hooks.event(payload));
        track(handling);
        await handling;
      },
    };
  };
}
`,
  render: (
    parts: BridgeParts
  ): string => `${parts.header} OpenCode's plugin loader scans no "hooks" family,
// so this file is the only trigger this plugin's declared hooks have on OpenCode.
import { opencodeServer, pluginBridge } from "../hooks/${BRIDGE_RUNTIME_FILE}";
import { setupOpencodeEvents } from "../hooks/opencode-events.js";
${parts.body}

export const ${parts.identifier} = opencodeServer(bridgeHooks);

export default {
  id: ${parts.descriptorId},
  server: ${parts.identifier},
  setup: (ctx) => setupOpencodeEvents(ctx, ${parts.identifier}),
};
`,
};

export const opencodeBridge = hostBridge(OPENCODE_HOST);
