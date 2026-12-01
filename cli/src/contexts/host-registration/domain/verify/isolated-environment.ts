import { pathRulesOf } from "../../../../shared/domain/paths.model.js";

/** What reaches a host from the machine, by name: how it finds its binary, how it reaches the
 * network, and how it reads text. Nothing else crosses, so no state of the machine's own can
 * reach a host that proves an install. */
const PASSED_THROUGH = [
  "PATH",
  "LANG",
  "LC_ALL",
  "TZ",
  "HTTPS_PROXY",
  "HTTP_PROXY",
  "NO_PROXY",
  "https_proxy",
  "http_proxy",
  "no_proxy",
  "NODE_EXTRA_CA_CERTS",
  "SSL_CERT_FILE",
  "SSL_CERT_DIR",
] as const;

const PASSED_THROUGH_ON_WINDOWS = ["SYSTEMROOT", "COMSPEC", "PATHEXT"] as const;

/** Where a host looks for its home, its configuration, its cache and its data, relative to the
 * profile: the variables every platform's tools read, set whichever platform this runs on. */
const RELOCATED_UNDER_PROFILE: Readonly<Record<string, readonly string[]>> = {
  HOME: [],
  USERPROFILE: [],
  XDG_CONFIG_HOME: [".config"],
  XDG_CACHE_HOME: [".cache"],
  XDG_DATA_HOME: [".local", "share"],
  APPDATA: ["AppData", "Roaming"],
  LOCALAPPDATA: ["AppData", "Local"],
};

export interface IsolatedEnvironmentInput {
  /** What the machine holds. */
  readonly ambient: Readonly<Record<string, string | undefined>>;
  readonly platform: string;
  /** The directory the host's whole state lives in. */
  readonly profile: string;
  /** The variables that hold the files this host writes, each given a directory of its own. */
  readonly stateVariables: readonly string[];
  /** A remote to read as another one: Git rewrites its URL, whoever asks. */
  readonly redirect?: { readonly from: string; readonly to: string };
}

export interface IsolatedEnvironment {
  readonly variables: Readonly<Record<string, string>>;
  /** The directories the variables name below the profile, which a host may need to find there. */
  readonly directories: readonly string[];
}

/** The environment a host runs in: the allow-list of the machine's, then every place it writes
 * moved under `profile`, then the redirect when asked. */
export function isolatedEnvironment(input: IsolatedEnvironmentInput): IsolatedEnvironment {
  const { ambient, platform, profile, stateVariables, redirect } = input;
  const { join } = pathRulesOf(platform);
  const allowed = [...PASSED_THROUGH, ...(platform === "win32" ? PASSED_THROUGH_ON_WINDOWS : [])];
  const relocated = [
    ...Object.entries(RELOCATED_UNDER_PROFILE).map(
      ([name, segments]) => [name, join(profile, ...segments)] as const
    ),
    ...stateVariables.map((name) => [name, join(profile, "state", name)] as const),
  ];
  const variables = {
    ...Object.fromEntries(allowed.flatMap((name) => passed(name, ambient))),
    ...Object.fromEntries(relocated),
    ...(redirect === undefined ? {} : redirected(redirect)),
  };
  return {
    variables,
    directories: relocated.map(([, directory]) => directory).filter((path) => path !== profile),
  };
}

function passed(
  name: string,
  ambient: IsolatedEnvironmentInput["ambient"]
): readonly (readonly [string, string])[] {
  const value = ambient[name];
  return value === undefined ? [] : [[name, value]];
}

function redirected(redirect: { from: string; to: string }): Record<string, string> {
  return {
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: `url.${redirect.to}.insteadOf`,
    GIT_CONFIG_VALUE_0: redirect.from,
  };
}
