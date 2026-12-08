/** Limit: a cache is a module-level `let` or a `Map`/`Set` a method mutates, no object literal. */
import {
  isCallExpression,
  isIdentifier,
  isNewExpression,
  isPropertyAccessExpression,
  isVariableStatement,
  type Node,
  NodeFlags,
  type SourceFile,
} from "typescript/unstable/ast";
import { present } from "../shared/testing/present.builder.js";
import { literalsOf, readEach, violation } from "./kind-rule-support.js";
import { kindsOf, type Violation } from "./kinds.js";
import { walk } from "./ts-project.js";

// A test reaches the repository through the repository-root builder.

const CLIMB = /["'`]((?:\.\.\/)+)[^"'`]*["'`]/g;
const CWD_PARENT = /process\.cwd\(\)\s*,\s*["']\.\.["']/g;
const PACKAGE_PARENT = /\b(?:resolve|join)\(\s*CLI_ROOT\s*,\s*["']\.\.["']/g;
const REPOSITORY_ROOT_BUILDER = "tests/shared/testing/repository-root.builder.ts";
/** The gate's own tests plant climbing literals on purpose; test data is never copied. */
const NEVER_COPIED = /^tests\/(?:architecture|fixtures|golden\/snapshots)\//;

/** A climbing test reads the wrong tree the day the package is copied, as a mutation run does. */
export function repositoryViolations(files: Readonly<Record<string, string>>): Violation[] {
  const out: Violation[] = [];
  for (const [file, text] of Object.entries(files)) {
    if (!file.startsWith("tests/") || file === REPOSITORY_ROOT_BUILDER || NEVER_COPIED.test(file))
      continue;
    const depth = file.split("/").length - 1;
    const climbs = [
      ...[...text.matchAll(CLIMB)].filter((m) => present(m[1]).length / 3 > depth).map((m) => m[0]),
      ...text.matchAll(CWD_PARENT).map((m) => m[0]),
      ...text.matchAll(PACKAGE_PARENT).map((m) => m[0]),
    ];
    for (const how of climbs) {
      out.push(
        violation(
          "repository",
          `${file} :: ${how}`,
          "leaves cli/ on its own",
          "a test reaches the repository through tests/shared/testing/repository-root.builder.ts",
          "import REPOSITORY_ROOT from it"
        )
      );
    }
  }
  return out;
}

// A host's plugin manifest path has one spelling outside the host's own profile: the canon's.

const SOURCE_SPELLING = "src/shared/domain/plugin/canon-paths.ts";
const HOST_PROFILES = ["src/composition/tool-profiles/", "src/contexts/tools/domain/behaviours/"];
const MANIFEST_PATH = /^\S*plugin\.json$/;
const HOST_FILE = /^(.+)\/(?:plugin|marketplace)\.json$/;

/** The directories the profiles keep a plugin manifest or a catalog in, read from their own
 * literals: a new host needs no edit here. */
function hostPluginDirs(files: Readonly<Record<string, string>>): string[] {
  const owners = Object.fromEntries(
    Object.entries(files).filter(([path]) => HOST_PROFILES.some((owner) => path.startsWith(owner)))
  );
  const dirs = readEach(owners, (_path, root) =>
    literalsOf(root).flatMap((text) => HOST_FILE.exec(text)?.[1] ?? [])
  );
  return [...new Set(dirs)];
}

/** A second spelling drifts from the profiles. */
export function manifestSpellingViolations(files: Readonly<Record<string, string>>): Violation[] {
  const dirs = hostPluginDirs(files);
  const hostDir = new RegExp(
    `(?:^|/)(?:${dirs.map((dir) => dir.replaceAll(".", "\\.")).join("|")})(?:/|$)`
  );
  const outsideTheOwners = Object.fromEntries(
    Object.entries(files).filter(
      ([path, text]) =>
        path.startsWith("src/") &&
        path !== SOURCE_SPELLING &&
        !HOST_PROFILES.some((owner) => path.startsWith(owner)) &&
        (text.includes("plugin.json") || dirs.some((dir) => text.includes(dir)))
    )
  );
  return readEach(outsideTheOwners, (path, root) =>
    literalsOf(root)
      .filter((text) => MANIFEST_PATH.test(text) || (dirs.length > 0 && hostDir.test(text)))
      .map((text) =>
        violation(
          "manifestSpelling",
          `${path} :: "${text}"`,
          "spells a host's plugin manifest path",
          "a manifest path comes from the canon's constants or from the tool catalog, never from a literal of its own",
          "import it from shared/domain/plugin/canon-paths.ts or ask pluginManifestProbes"
        )
      )
  );
}

// A test file stays small enough to hold in mind.

export const MAX_TEST_LINES = 800;

/** Lines as `wc -l` counts them. */
export function sizeViolations(files: Readonly<Record<string, string>>): Violation[] {
  return Object.entries(files)
    .filter(
      ([path, text]) =>
        /\.test\.ts$/.test(path) &&
        !path.startsWith("tests/fixtures/") &&
        text.split("\n").length - 1 > MAX_TEST_LINES
    )
    .map(([path]) =>
      violation(
        "size",
        path,
        `carries more than ${MAX_TEST_LINES} lines`,
        `a test file holds at most ${MAX_TEST_LINES} lines`,
        "split it by situation"
      )
    );
}

/** The two homes of the project-or-user union: `Scope` for registrations, a credential level. */
const SCOPE_HOMES: readonly string[] = [
  "src/shared/domain/scope.ts",
  "src/contexts/auth/contract/credential.ts",
];

/** The two literals with another union member between them go unseen. */
const INLINE_UNION = /"project"\s*\|\s*"user"|"user"\s*\|\s*"project"/;

export function scopeViolations(files: Readonly<Record<string, string>>): Violation[] {
  return Object.entries(files)
    .filter(([path, text]) => !SCOPE_HOMES.includes(path) && INLINE_UNION.test(text))
    .map(([path]) =>
      violation(
        "scope",
        path,
        'spells the union "project" | "user" inline',
        "the project-or-user union is the Scope type",
        "write Scope from shared/domain/scope.js"
      )
    );
}

// A command the binary names is spoken by presentation alone.

/** A command or placeholder, never the prose word after the name. */
const BINARY_NAMED = /\baidd ([a-z][a-z-]*|<)/g;

/** Presentation words the command a person is told to run. */
export function binaryViolations(
  files: Readonly<Record<string, string>>,
  declared: ReadonlySet<string>
): Violation[] {
  const below = Object.fromEntries(
    Object.entries(files).filter(
      ([path, text]) => !path.startsWith("src/presentation/") && text.includes("aidd ")
    )
  );
  return readEach(below, (path, root) =>
    literalsOf(root)
      .filter((text) =>
        [...text.matchAll(BINARY_NAMED)].some(([, word]) => word === "<" || declared.has(word))
      )
      .map((text) =>
        violation(
          "binary",
          `${path} :: ${JSON.stringify(text)}`,
          "names the binary outside presentation",
          "a command a person is told to run is worded by presentation, from a code and its facts",
          "return the code and its facts, and word the command in src/presentation"
        )
      )
  );
}

// The domain holds no clock, no logging and no memo.

const DOMAIN_KINDS = ["model", "profile"];
const CLOCK_CALLS: readonly string[] = [
  "Date.now",
  "performance.now",
  "process.hrtime",
  "process.hrtime.bigint",
];
const MEMO_CONTAINERS: readonly string[] = ["Map", "Set", "WeakMap", "WeakSet"];
const MEMO_WRITES: readonly string[] = ["set", "add", "delete", "clear"];

/** `a.b.c` as text when every link is a plain name, else nothing. */
function dotted(node: Node): string | undefined {
  if (isIdentifier(node)) return node.text;
  if (!isPropertyAccessExpression(node)) return undefined;
  const owner = dotted(node.expression);
  return owner && `${owner}.${node.name.text}`;
}

/** Each with whether it is a `const` and what builds it. */
function moduleBindings(root: SourceFile) {
  return root.statements.filter(isVariableStatement).flatMap((statement) =>
    statement.declarationList.declarations.flatMap(({ name, initializer }) =>
      isIdentifier(name)
        ? [
            {
              name: name.text,
              isConst: (statement.declarationList.flags & NodeFlags.Const) !== 0,
              type:
                initializer && isNewExpression(initializer)
                  ? dotted(initializer.expression)
                  : undefined,
            },
          ]
        : []
    )
  );
}

/** The module-level `let`s of a file, and its `Map`s and `Set`s by name. */
function moduleState(root: SourceFile): { lets: string[]; containers: Map<string, string> } {
  const bindings = moduleBindings(root);
  return {
    lets: bindings.filter((b) => !b.isConst).map((b) => b.name),
    containers: new Map(
      bindings.flatMap((b) =>
        b.isConst && b.type && MEMO_CONTAINERS.includes(b.type) ? [[b.name, b.type] as const] : []
      )
    ),
  };
}

function worldRead(node: Node): string | undefined {
  if (isNewExpression(node)) {
    return dotted(node.expression) === "Date" && !node.arguments?.length ? "new Date()" : undefined;
  }
  const callee = isCallExpression(node) ? dotted(node.expression) : undefined;
  return callee && (CLOCK_CALLS.includes(callee) || callee.startsWith("console."))
    ? `${callee}()`
    : undefined;
}

/** The name a `name.set(...)`-like call writes to, if the node is one. */
function writtenName(node: Node): string | undefined {
  const callee = isCallExpression(node) ? dotted(node.expression) : undefined;
  const [owner, method, ...rest] = callee?.split(".") ?? [];
  return owner && method && rest.length === 0 && MEMO_WRITES.includes(method) ? owner : undefined;
}

/** The clock and `console.` calls of a file, and the module-level names a method call writes. */
function calls(root: SourceFile): { impure: string[]; written: Set<string> } {
  const impure: string[] = [];
  const written = new Set<string>();
  walk(root, (node) => {
    const read = worldRead(node);
    if (read) impure.push(read);
    const name = writtenName(node);
    if (name) written.add(name);
  });
  return { impure, written };
}

/** A string that spells a clock or console call is text, never a call. */
function impurities(root: SourceFile): string[] {
  const { lets, containers } = moduleState(root);
  const { impure, written } = calls(root);
  return [
    ...impure,
    ...lets.map((name) => `module-level let ${name}`),
    ...[...containers]
      .filter(([name]) => written.has(name))
      .map(([name, type]) => `module-level ${type} ${name} written`),
  ];
}

/** Time comes in through the clock port; a memo lives in the lifetime's owner. */
export function purityViolations(files: Readonly<Record<string, string>>): Violation[] {
  const domain = Object.fromEntries(
    Object.entries(files).filter(([path]) =>
      kindsOf(path).some((kind) => DOMAIN_KINDS.includes(kind))
    )
  );
  return readEach(domain, (path, root) =>
    impurities(root).map((what) =>
      violation(
        "purity",
        `${path} :: ${what}`,
        "is not pure",
        "the domain holds no clock, no logging and no memo",
        "take time from the clock port, return a fact instead of logging, and keep a cache in application or infrastructure"
      )
    )
  );
}

const ASSET_IMPORT =
  /^\s*(?:import|export)\b[^"';]*?\bfrom\s*["']([^"']+\.(?:cjs|txt|json|md))["']/gm;

/** The domain receives raw asset text from composition, through a port or as data. */
export function domainAssetViolations(files: Readonly<Record<string, string>>): Violation[] {
  return Object.entries(files)
    .filter(([path]) => /^src\/(?:contexts\/[^/]+|shared)\/domain\//.test(path))
    .flatMap(([path, text]) =>
      [...text.matchAll(ASSET_IMPORT)].map((match) =>
        violation(
          "domainAsset",
          `${path} :: ${match[1]}`,
          "imports a raw asset",
          "a domain imports no raw asset",
          "import it in composition and hand the text in as a parameter or through a port"
        )
      )
    );
}
