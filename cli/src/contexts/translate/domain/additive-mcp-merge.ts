/** Purely additive: a colliding key is skipped unless `force`; a user-owned server is kept. */
/** No strip step and no inverse, unlike the OpenCode merge: flat mode is fire-and-forget. */
export function mergeAdditiveMcp(
  existing: string | null,
  incoming: Record<string, unknown>,
  { force, serversKey }: { force: boolean; serversKey: string }
): { mergedContent: string; collisions: ReadonlyArray<string> } {
  const { full, servers } = parseExisting(existing, serversKey);
  const { servers: mergedServers, collisions } = applyIncoming(servers, incoming, force);
  const merged: Record<string, unknown> = { ...full, [serversKey]: mergedServers };
  return { mergedContent: `${JSON.stringify(merged, null, 2)}\n`, collisions };
}

function parseExisting(
  content: string | null,
  serversKey: string
): {
  full: Record<string, unknown>;
  servers: Record<string, unknown>;
} {
  const parsed = content === null ? {} : (JSON.parse(content) as Record<string, unknown>);
  return {
    full: parsed,
    servers: (parsed[serversKey] as Record<string, unknown>) ?? {},
  };
}

function applyIncoming(
  existingServers: Record<string, unknown>,
  incoming: Record<string, unknown>,
  force: boolean
): { servers: Record<string, unknown>; collisions: ReadonlyArray<string> } {
  const servers = { ...existingServers };
  const collisions: string[] = [];
  for (const [key, value] of Object.entries(incoming)) {
    if (key in servers && !force) {
      collisions.push(key);
      continue;
    }
    servers[key] = value;
  }
  return { servers, collisions };
}
