/** A remote address a run reaches at another one: Git reads `from` as `to`. */
export interface GitRedirect {
  readonly from: string;
  readonly to: string;
}

/** The Git configuration of a redirect, given through the environment: for `GitOptions.env`, or
 * for the environment of a host that runs Git itself. */
export function gitRedirectEnvironment(redirect: GitRedirect): Record<string, string> {
  return {
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: `url.${redirect.to}.insteadOf`,
    GIT_CONFIG_VALUE_0: redirect.from,
  };
}
