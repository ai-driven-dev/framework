import { InMemoryFileAdapter } from "./in-memory-file-adapter.fake.js";

/** A seeded backslash never reaches the code that normalises one: the double keys on "/" alone. */
export class WindowsListingFileAdapter extends InMemoryFileAdapter {
  override async listFilesRecursive(dirPath: string): Promise<string[]> {
    const listed = await super.listFilesRecursive(dirPath);
    const dir = dirPath.endsWith("/") ? dirPath.slice(0, -1) : dirPath;
    return listed.map((path) =>
      path.startsWith(`${dir}/`)
        ? `${dir}\\${path.slice(dir.length + 1).replaceAll("/", "\\")}`
        : path
    );
  }
}
