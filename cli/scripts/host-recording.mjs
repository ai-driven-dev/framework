/* Drives a real host binary through its plugin and marketplace subcommands inside a throwaway
 * HOME and returns what it did, scrubbed of this machine. Used by `pnpm record:host <host>`, which
 * writes the answer under tests/fixtures/hosts, and by the contract suites that compare a live
 * host with that recording.
 *
 * No command here calls a model or needs a login: only subcommands over local marketplaces the
 * recording writes itself, and a Git catalog it serves itself on 127.0.0.1. The host sees a minimal
 * environment, never the caller's. POSIX only. */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { serveGitCatalog } from "./host-git-catalog.mjs";

const COMMAND_TIMEOUT_MS = 120000;
const MARKETPLACE_NAME = { claude: "mk-one", codex: "cx-one", copilot: "mk-one" };
const TERMINAL_CODES = new RegExp(`${String.fromCharCode(27)}\\[[0-9;?]*[A-Za-z]`, "g");
const PLUGIN_REF = (host) => `p@${MARKETPLACE_NAME[host]}`;
const GIT_CATALOG_REF = "v1.0.0";
const GIT_CATALOG_OTHER_REF = "v2.0.0";

/** How each host adds the served Git catalog pinned to a release, and installs from it. A host
 * with `switchRef` is also recorded moving its registration to the other release. */
const GIT_CATALOG_STEPS = {
  claude: {
    add: (url, ref = GIT_CATALOG_REF) => [
      "plugin",
      "marketplace",
      "add",
      `${url}#${ref}`,
      "--scope",
      "user",
    ],
    install: (ref) => ["plugin", "install", ref, "--scope", "user", "--yes"],
    switchRef: true,
    addAtProjectScope: (url) => [
      "plugin",
      "marketplace",
      "add",
      `${url}#${GIT_CATALOG_REF}`,
      "--scope",
      "local",
    ],
  },
  codex: {
    add: (url, ref = GIT_CATALOG_REF) => ["plugin", "marketplace", "add", url, "--ref", ref],
    install: (ref) => ["plugin", "add", ref],
    switchRef: true,
  },
  copilot: {
    add: (url) => ["plugin", "marketplace", "add", `${url}#${GIT_CATALOG_REF}`],
    install: (ref) => ["plugin", "install", ref],
  },
};

const HOSTS = {
  claude: {
    binary: "claude",
    registryFiles: [".claude/plugins/known_marketplaces.json"],
    projectFiles: [".claude/settings.local.json"],
    treeRoot: undefined,
  },
  codex: {
    binary: "codex",
    registryFiles: [".codex/config.toml"],
    treeRoot: ".codex/plugins/cache",
  },
  copilot: {
    binary: "copilot",
    registryFiles: [".copilot/settings.json"],
    treeRoot: undefined,
  },
};

export const RECORDED_HOSTS = Object.keys(HOSTS);

/** `undefined` when the host binary is not on PATH. */
export function hostVersion(host) {
  const sandbox = createSandbox();
  try {
    const run = spawnSync(HOSTS[host].binary, ["--version"], {
      cwd: sandbox.proj,
      env: sandbox.env,
      encoding: "utf-8",
      timeout: 30000,
    });
    if (run.error !== undefined || run.status !== 0) return undefined;
    return /\d+\.\d+\.\d+/.exec(run.stdout)?.[0];
  } finally {
    sandbox.dispose();
  }
}

/** Nothing of the caller's but PATH, so no credential reaches a host. */
export function createSandbox() {
  const work = realpathSync(mkdtempSync(join(tmpdir(), "aidd-host-recording-")));
  const home = join(work, "home");
  const proj = join(work, "proj");
  const markets = join(work, "markets");
  for (const dir of [home, join(home, ".codex"), proj, markets])
    mkdirSync(dir, { recursive: true });
  const tmp = join(work, "tmp");
  mkdirSync(tmp);
  const env = {
    PATH: process.env.PATH ?? "",
    HOME: home,
    TMPDIR: tmp,
    CLAUDE_CONFIG_DIR: join(home, ".claude"),
    CODEX_HOME: join(home, ".codex"),
    COPILOT_HOME: join(home, ".copilot"),
    COPILOT_CACHE_HOME: join(home, ".cache", "copilot"),
    XDG_CONFIG_HOME: join(home, ".config"),
    XDG_CACHE_HOME: join(home, ".cache"),
    XDG_DATA_HOME: join(home, ".local", "share"),
    XDG_STATE_HOME: join(home, ".local", "state"),
  };
  return { work, home, proj, markets, env, dispose: () => rmSync(work, { recursive: true }) };
}

/** A local marketplace named for the host, holding one plugin `p` at `version`, in the format the
 * host reads. */
export function writeMarketplace(host, dir, plugin = "p", version = "1.0.0") {
  const name = MARKETPLACE_NAME[host];
  const manifestDir = host === "codex" ? ".codex-plugin" : ".claude-plugin";
  const pluginDir = join(dir, "plugins", plugin);
  const manifest = { name: "p", version, description: "d" };
  mkdirSync(join(pluginDir, manifestDir), { recursive: true });
  mkdirSync(join(pluginDir, "skills", "s"), { recursive: true });
  writeFileSync(
    join(pluginDir, manifestDir, "plugin.json"),
    JSON.stringify(host === "codex" ? { ...manifest, skills: "./skills" } : manifest)
  );
  writeFileSync(
    join(pluginDir, "skills", "s", "SKILL.md"),
    "---\nname: s\ndescription: d\n---\nx\n"
  );
  const catalogDir = join(dir, host === "codex" ? ".agents/plugins" : ".claude-plugin");
  mkdirSync(catalogDir, { recursive: true });
  const entry =
    host === "codex"
      ? {
          name: plugin,
          source: { source: "local", path: `./plugins/${plugin}` },
          policy: { installation: "AVAILABLE", authentication: "ON_USE" },
          category: "Developer Tools",
        }
      : { name: plugin, source: `./plugins/${plugin}`, description: "d" };
  const catalog =
    host === "codex"
      ? { name, interface: { displayName: name }, plugins: [entry] }
      : { name, owner: { name: "o" }, plugins: [entry] };
  writeFileSync(join(catalogDir, "marketplace.json"), JSON.stringify(catalog));
}

/** Leaves what a host already installed from the catalogue behind. */
function bumpPlugin(host, dir, version) {
  const manifestDir = host === "codex" ? ".codex-plugin" : ".claude-plugin";
  const file = join(dir, "plugins", "p", manifestDir, "plugin.json");
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf-8")), version }));
}

function scrubberFor(sandbox) {
  const replacements = [
    [sandbox.home, "<home>"],
    [sandbox.proj, "<proj>"],
    [sandbox.markets, "<markets>"],
    [sandbox.work, "<work>"],
  ];
  return (text) => {
    let scrubbed = text
      .replace(TERMINAL_CODES, "")
      .replace(/127\.0\.0\.1:\d+/g, "127.0.0.1:<port>")
      .replace(/\b[0-9a-f]{40}\b/g, "<sha>")
      .replace(/\b\d+ms\b/g, "<duration>")
      .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g, "<timestamp>");
    for (const [path, placeholder] of replacements)
      scrubbed = scrubbed.replaceAll(path, placeholder);
    return scrubbed;
  };
}

function listTree(root) {
  if (!existsSync(root)) return [];
  const paths = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      paths.push(relative(root, full));
      if (entry.isDirectory()) walk(full);
    }
  };
  walk(root);
  return paths.sort();
}

export function recordHost(host) {
  const spec = HOSTS[host];
  const version = hostVersion(host);
  if (version === undefined) throw new Error(`${spec.binary} is not on PATH`);
  const sandbox = createSandbox();
  try {
    const scrub = scrubberFor(sandbox);
    const steps = [];
    const marketA = join(sandbox.markets, "a");
    const marketB = join(sandbox.markets, "b");
    writeMarketplace(host, marketA);
    writeMarketplace(host, marketB);

    const step = (id, args) => {
      const run = spawnSync(spec.binary, args, {
        cwd: sandbox.proj,
        env: sandbox.env,
        encoding: "utf-8",
        timeout: COMMAND_TIMEOUT_MS,
        stdio: ["ignore", "pipe", "pipe"],
      });
      const files = {};
      for (const file of spec.registryFiles) {
        const path = join(sandbox.home, file);
        if (existsSync(path)) files[file] = scrub(readFileSync(path, "utf-8"));
      }
      for (const file of spec.projectFiles ?? []) {
        const path = join(sandbox.proj, file);
        if (existsSync(path)) files[`<proj>/${file}`] = scrub(readFileSync(path, "utf-8"));
      }
      steps.push({
        id,
        args: args.map(scrub),
        status: run.status,
        stdout: scrub(run.stdout ?? ""),
        stderr: scrub(run.stderr ?? ""),
        files,
        ...(spec.treeRoot === undefined
          ? {}
          : { tree: listTree(join(sandbox.home, spec.treeRoot)) }),
      });
    };

    const ref = PLUGIN_REF(host);
    const name = MARKETPLACE_NAME[host];
    if (host === "claude") {
      step("add-first-source", ["plugin", "marketplace", "add", marketA]);
      step("add-second-source", ["plugin", "marketplace", "add", marketB]);
      step("marketplace-list", ["plugin", "marketplace", "list", "--json"]);
      step("install-local-scope", ["plugin", "install", ref, "--scope", "local", "--yes"]);
      step("uninstall-user-scope", ["plugin", "uninstall", ref, "--scope", "user", "--yes"]);
      step("plugin-list-after-refusal", ["plugin", "list", "--json"]);
      bumpPlugin(host, marketB, "1.1.0");
      step("plugin-list-catalogue-ahead", ["plugin", "list", "--json"]);
      step("update-plugin", ["plugin", "update", ref, "--scope", "local"]);
      step("plugin-list-after-update", ["plugin", "list", "--json"]);
      step("uninstall-local-scope", ["plugin", "uninstall", ref, "--scope", "local", "--yes"]);
      step("remove-marketplace", ["plugin", "marketplace", "remove", name]);
    } else if (host === "codex") {
      step("add-first-source", ["plugin", "marketplace", "add", marketA]);
      step("add-second-source", ["plugin", "marketplace", "add", marketB]);
      step("marketplace-list", ["plugin", "marketplace", "list", "--json"]);
      step("upgrade-local-marketplace", ["plugin", "marketplace", "upgrade", name]);
      step("install", ["plugin", "add", ref]);
      step("plugin-list", ["plugin", "list", "--json"]);
      bumpPlugin(host, marketA, "1.1.0");
      step("plugin-list-catalogue-ahead", ["plugin", "list", "--json"]);
      step("reinstall-over-installed", ["plugin", "add", ref]);
      step("plugin-list-after-reinstall", ["plugin", "list", "--json"]);
      step("remove", ["plugin", "remove", ref]);
      step("remove-marketplace", ["plugin", "marketplace", "remove", name]);
    } else {
      step("add-first-source", ["plugin", "marketplace", "add", marketA]);
      step("add-second-source", ["plugin", "marketplace", "add", marketB]);
      step("marketplace-list", ["plugin", "marketplace", "list", "--json"]);
      step("install", ["plugin", "install", ref]);
      step("update-plugin", ["plugin", "update", ref]);
      step("update-marketplace-present", ["plugin", "marketplace", "update", name]);
      renameSync(marketA, `${marketA}-gone`);
      step("update-marketplace-vanished", ["plugin", "marketplace", "update", name]);
      renameSync(`${marketA}-gone`, marketA);
      step("plugin-list", ["plugin", "list", "--json"]);
      step("uninstall", ["plugin", "uninstall", ref]);
      step("plugin-list-after-uninstall", ["plugin", "list", "--json"]);
      step("remove-marketplace", ["plugin", "marketplace", "remove", name]);
    }
    recordGitCatalog({ host, sandbox, step });
    return { host, version, steps };
  } finally {
    sandbox.dispose();
  }
}

/** Adds a Git catalog pinned to its first release while its second is the branch's tip, installs
 * from it and lists what the host holds: the version listed says which release the ref pinned. */
function recordGitCatalog({ host, sandbox, step }) {
  const steps = GIT_CATALOG_STEPS[host];
  const catalog = serveGitCatalog({
    work: sandbox.work,
    writeRelease: (dir, version) => writeMarketplace(host, dir, "p", version),
  });
  try {
    step("add-git-at-ref", steps.add(catalog.url));
    step("install-from-git", steps.install(PLUGIN_REF(host)));
    step("plugin-list-from-git", ["plugin", "list", "--json"]);
    if (steps.switchRef) recordRefSwitch({ host, url: catalog.url, step });
  } finally {
    catalog.stop();
  }
}

/** How the host lists a Git registration, then the switch to another release: remove, add at the
 * other ref, what stays installed, and a reinstall. */
function recordRefSwitch({ host, url, step }) {
  const { add, install, addAtProjectScope } = GIT_CATALOG_STEPS[host];
  const name = MARKETPLACE_NAME[host];
  step("marketplace-list-after-git-add", ["plugin", "marketplace", "list", "--json"]);
  step("remove-git-marketplace", ["plugin", "marketplace", "remove", name]);
  step("plugin-list-after-git-remove", ["plugin", "list", "--json"]);
  step("add-git-at-other-ref", add(url, GIT_CATALOG_OTHER_REF));
  step("marketplace-list-after-ref-switch", ["plugin", "marketplace", "list", "--json"]);
  step("reinstall-after-ref-switch", install(PLUGIN_REF(host)));
  step("plugin-list-after-ref-switch", ["plugin", "list", "--json"]);
  if (addAtProjectScope === undefined) return;
  step("remove-git-before-project-scope", ["plugin", "marketplace", "remove", name]);
  step("add-git-at-project-scope", addAtProjectScope(url));
  step("marketplace-list-at-project-scope", ["plugin", "marketplace", "list", "--json"]);
}
