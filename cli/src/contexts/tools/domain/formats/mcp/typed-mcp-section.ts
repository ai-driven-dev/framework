import { asPlainObject } from "../../../../../shared/domain/reading/plain-object.js";
import { McpConfigError } from "../../../../../shared/domain/shared.error.js";
import { InvalidMcpServerConfigError } from "../../../contract/errors/tools.error.js";

interface TypedLocalServer {
  type: "local";
  command: string[];
  enabled: boolean;
  environment?: Record<string, string>;
}

interface TypedRemoteServer {
  type: "remote";
  url: string;
  enabled: boolean;
}

type TypedServer = TypedLocalServer | TypedRemoteServer;

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isStringMap(value: unknown): value is Record<string, string> {
  const map = asPlainObject(value);
  return map !== null && Object.values(map).every((item) => typeof item === "string");
}

function convertRawServer(name: string, value: unknown): TypedServer {
  const server = asPlainObject(value);
  if (server === null) throw new InvalidMcpServerConfigError(name);
  const enabled = server.disabled !== true;
  if (typeof server.command === "string") {
    const { args = [], env = {} } = server;
    if (!isStringList(args) || !isStringMap(env)) throw new InvalidMcpServerConfigError(name);
    const local: TypedLocalServer = { type: "local", command: [server.command, ...args], enabled };
    if (Object.keys(env).length > 0) local.environment = env;
    return local;
  }
  if (typeof server.url === "string") {
    return { type: "remote", url: server.url, enabled };
  }
  throw new InvalidMcpServerConfigError(name);
}

function typedServers(content: string): Record<string, TypedServer> {
  const config = asPlainObject(JSON.parse(content));
  if (config === null) throw new McpConfigError("MCP config must be a JSON object");
  const servers = config.mcpServers === undefined ? {} : asPlainObject(config.mcpServers);
  if (servers === null) throw new McpConfigError("MCP config's mcpServers must be a JSON object");
  const mcp: Record<string, TypedServer> = {};
  for (const [name, server] of Object.entries(servers)) {
    mcp[name] = convertRawServer(name, server);
  }
  return mcp;
}

export function toTypedMcpSection(content: string): string {
  return JSON.stringify({ mcp: typedServers(content) }, null, 2);
}

export function collectTypedMcp(
  builtPlugins: readonly string[],
  pluginMcp: ReadonlyMap<string, string>
): Record<string, unknown> {
  const incoming: Record<string, unknown> = {};
  for (const plugin of builtPlugins) {
    const raw = pluginMcp.get(plugin);
    if (raw === undefined) continue;
    Object.assign(incoming, typedServers(raw));
  }
  return incoming;
}
