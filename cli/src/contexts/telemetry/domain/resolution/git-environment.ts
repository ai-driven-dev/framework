/** git exports `GIT_DIR` and friends to children; left in place they override `cwd`. */
export function environmentWithoutGitVariables(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(env).filter(([key]) => !key.startsWith("GIT_")));
}
