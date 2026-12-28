/** Limit: a follow-up sent from `dispose` fails (`kilo run` exits first); no person channel. */
/** Limit: a plugin's toast was never seen rendered. */

import {
  BRIDGE_RUNTIME_FILE,
  type BridgeHost,
  type BridgeNativeEvents,
  type BridgeParts,
  generateBridge,
  generateBridgeRuntime,
} from "../../bridges/event-bridge.js";
import type { GeneratedBridge } from "../../formats/hooks/flat-routes.js";

/** Kilo is OpenCode's fork: same plugin hooks. */
export const KILO_BRIDGE_NATIVES: BridgeNativeEvents = [
  "session.created",
  "tool.execute.after",
  "session.idle",
  "tool.execute.before",
  "chat.message",
];

const KILO_HOST: BridgeHost = {
  identifierSuffix: "KiloHooks",
  label: "Kilo",
  natives: KILO_BRIDGE_NATIVES,
  serverSource: `/** A plugin's Kilo server, over the hooks its \`pluginBridge\` call made. */
export function kiloServer(bridgeHooks) {
  return async ({ directory, client }) => bridgeHooks({ directory, client, followUp: "promptAsync" });
}
`,
  render: (parts: BridgeParts): string => `${parts.header}
import { kiloServer, pluginBridge } from "../hooks/${BRIDGE_RUNTIME_FILE}";
${parts.body}

const ${parts.identifier} = kiloServer(bridgeHooks);

export default { id: ${parts.descriptorId}, server: ${parts.identifier} };
`,
};

export function generateKiloHooksBridge(
  rawHooksJson: string,
  plugin: string,
  hookLimitMs?: number
): GeneratedBridge {
  return generateBridge(KILO_HOST, rawHooksJson, { plugin, hookLimitMs });
}

export const kiloBridgeRuntime = (): string => generateBridgeRuntime(KILO_HOST);
