/** Limits: V2 has no toast or promptAsync, never calls V1 dispose; a throw has no reason. */
/** So no message reaches the person, and no script refuses. */
/** Limit: a Code Mode call was not observed reaching a hook. */
/** Limit: a child session's prompt reaches UserPromptSubmit. */

import {
  BRIDGE_RUNTIME_FILE,
  type BridgeHost,
  type BridgeNativeEvents,
  type BridgeParts,
  generateBridge,
  generateBridgeRuntime,
} from "../../bridges/event-bridge.js";
import type { GeneratedBridge } from "../../formats/hooks/flat-routes.js";

/** SessionStart runs on the first event naming a session; `session.created` marks a new one. */
export const OPENCODE_BRIDGE_NATIVES: BridgeNativeEvents = [
  "session.created",
  "tool.execute.after",
  "session.idle",
  "tool.execute.before",
  "chat.message",
];

// Plugin names already start with "aidd-", so an "Aidd" prefix would stutter.
const OPENCODE_HOST: BridgeHost = {
  identifierSuffix: "Hooks",
  label: "OpenCode",
  natives: OPENCODE_BRIDGE_NATIVES,
  serverSource: `/** The person's message goes to the TUI's toast. Never awaited: the call comes back only once the
 * server is up, and a toast the TUI cannot show is not worth holding a hook for. */
function showToast(client, person) {
  if (!person) return;
  Promise.resolve()
    .then(() => client.tui.showToast({ body: { message: person, variant: "warning" } }))
    .catch(() => {});
}

/** A plugin's OpenCode server, over the hooks its \`pluginBridge\` call made. */
export function opencodeServer(bridgeHooks) {
  return async (input) => {
    // Stop handlings in flight: \`opencode run\` exits once the session is idle, so dispose waits.
    let pending = Promise.resolve();
    // Limit: an event reaching an instance after its dispose was never captured; a disposed
    // instance relays none, so a Stop is never run by two instances at once.
    let disposed = false;
    const hooks = bridgeHooks({
      directory: input.directory,
      client: input.client,
      followUp: "prompt",
      show: (person) => showToast(input.client, person),
      track: (handling) => {
        pending = Promise.all([pending, handling]).then(() => {});
      },
    });
    return {
      ...hooks,
      dispose: async () => {
        disposed = true;
        await pending;
      },
      event: async (payload) => {
        if (!disposed) await hooks.event(payload);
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

export function generateOpencodeHooksBridge(
  rawHooksJson: string,
  plugin: string,
  hookLimitMs?: number
): GeneratedBridge {
  return generateBridge(OPENCODE_HOST, rawHooksJson, { plugin, hookLimitMs });
}

export const opencodeBridgeRuntime = (): string => generateBridgeRuntime(OPENCODE_HOST);
