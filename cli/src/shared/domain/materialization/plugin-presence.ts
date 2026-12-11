export interface PluginPresence {
  readonly hasAgents: boolean;
  readonly agentsList: readonly string[];
  readonly skillsList: readonly string[];
  readonly hasCommands: boolean;
  readonly hasHooksJson: boolean;
  readonly hooks: Readonly<Record<string, unknown>>;
  readonly hasMcpJson: boolean;
  readonly mcpServers: Readonly<Record<string, unknown>>;
}
