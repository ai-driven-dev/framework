/** git exports `GIT_DIR`, `GIT_WORK_TREE` and friends into every process it spawns; left in place, a `git` call reads the repository the environment names rather than the one at `cwd`. */
export function environmentWithoutGitVariables(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(env).filter(([key]) => !key.startsWith("GIT_")));
}
