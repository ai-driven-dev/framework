/** Each call starts and closes a compiler process: a caller reads all it needs inside `run`. */
import { tmpdir } from "node:os";
import type { Node } from "typescript/ast";
import { createFileSystemLayer } from "typescript/fs";
import { API, type Project } from "typescript/sync";
import { present } from "../shared/testing/present.builder.js";

export function walk(node: Node, visit: (node: Node) => void): void {
  visit(node);
  node.forEachChild((child) => {
    walk(child, visit);
  });
}

function openFirst(
  api: API,
  tsconfig: string,
  fileSystem?: ReturnType<typeof createFileSystemLayer>
): Project {
  const [project] = api.createSnapshot({ openProjects: [tsconfig], fileSystem }).getProjects();
  if (!project) throw new Error("the compiler opened no project");
  return project;
}

/** The project at `cwd`, read through its `tsconfig.json`. */
export function withRealProject<T>(cwd: string, run: (project: Project) => T): T {
  const api = new API({ cwd });
  try {
    return run(openFirst(api, `${cwd}/tsconfig.json`));
  } finally {
    api.close();
  }
}

export function withVirtualProject<T>(
  name: string,
  files: Readonly<Record<string, string>>,
  compilerOptions: Readonly<Record<string, unknown>>,
  run: (project: Project, at: (path: string) => string) => T
): T {
  const root = `${tmpdir().replaceAll("\\", "/")}/${name}`;
  const at = (path: string) => `${root}/${path}`;
  const paths = Object.keys(files);
  const api = new API({ cwd: root });
  const fileSystem = createFileSystemLayer([
    [at("tsconfig.json"), JSON.stringify({ compilerOptions, files: paths.map(at) })],
    ...paths.map((path) => [at(path), present(files[path])] as const),
  ]);
  try {
    return run(openFirst(api, at("tsconfig.json"), fileSystem), at);
  } finally {
    api.close();
  }
}
