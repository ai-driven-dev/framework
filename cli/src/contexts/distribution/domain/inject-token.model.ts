interface HostMatcher {
  /** The forge's registered domain. Matched against the URL's own host, never its text. */
  host: string;
  authPrefix: string;
}

const HOST_MATCHERS: readonly HostMatcher[] = [
  { host: "github.com", authPrefix: "x-access-token:" },
  { host: "gitlab.com", authPrefix: "oauth2:" },
  { host: "bitbucket.org", authPrefix: "x-token-auth:" },
  { host: "dev.azure.com", authPrefix: ":" },
];

/** Matches the host a URL addresses, not its text: `notgithub.com/x` gets no credential. */
function hostnameOf(url: string): string | null {
  // biome-ignore lint/plugin: a string that is no URL has no host
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function matcherFor(hostname: string): HostMatcher | undefined {
  return HOST_MATCHERS.find((m) => hostname === m.host || hostname.endsWith(`.${m.host}`));
}

export function injectTokenIntoUrl(url: string, token: string | undefined): string {
  if (!token || !url.startsWith("https://")) return url;
  const hostname = hostnameOf(url);
  if (hostname === null) return url;
  const matcher = matcherFor(hostname);
  const authPrefix = matcher?.authPrefix ?? "";
  return url.replace("https://", `https://${authPrefix}${token}@`);
}

/** A credential typed into a source URL otherwise travels into the error a failed clone
 * prints and into the cache directory's name, where it is written to disk and stays. It is
 * dropped from every http(s) address of `text`, a URL or a failure message. */
export function withoutCredentials(text: string): string {
  return text.replace(/(https?:\/\/)[^/@\s]*@/g, "$1");
}
