/** Limit: a follow-up sent from `dispose` fails (`kilo run` exits first); no person channel. */
/** Limit: a plugin's toast was never seen rendered. */

import {
  BRIDGE_NATIVES,
  BRIDGE_RUNTIME_FILE,
  type BridgeHost,
  type BridgeParts,
  hostBridge,
} from "../../bridges/event-bridge.js";

const KILO_HOST: BridgeHost = {
  identifierSuffix: "KiloHooks",
  label: "Kilo",
  natives: BRIDGE_NATIVES,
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

export const kiloBridge = hostBridge(KILO_HOST);
