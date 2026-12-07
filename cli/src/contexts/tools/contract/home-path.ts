import { join } from "node:path";

export type HomePath =
  | HomeTemplate
  | { readonly env: string; readonly fallback: HomeTemplate; readonly relative: string };

/** A `/`-separated path whose `{home}` segment stands for the home directory. */
export type HomeTemplate = string;

/** Reads one environment variable, undefined when it is unset. */
export type EnvironmentReader = (name: string) => string | undefined;

const HOME_SEGMENT = "{home}";

/** The path a template names under `home`. */
export function resolveHomeTemplate(template: HomeTemplate, home: string): string {
  return join(...template.split("/").map((segment) => (segment === HOME_SEGMENT ? home : segment)));
}

/** The path a declaration names under `home`, or under the directory its variable names. An empty variable counts as unset. */
export function resolveHomePath(path: HomePath, home: string, env: EnvironmentReader): string {
  if (typeof path === "string") return resolveHomeTemplate(path, home);
  return join(
    env(path.env) || resolveHomeTemplate(path.fallback, home),
    ...path.relative.split("/")
  );
}
