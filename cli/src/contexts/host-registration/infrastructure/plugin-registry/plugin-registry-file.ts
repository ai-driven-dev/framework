import { readFile } from "node:fs/promises";
import { describeError } from "../../../../shared/domain/describe-error.js";
import { isErrnoException } from "../../../../shared/domain/reading/json-file.js";

interface Reading {
  readonly location: string;
}

/** An absent file is an answer; one that cannot be opened or understood is unreadable. */
export async function readPluginRegistryFile<Read extends Reading>(
  path: string,
  layout: (content: string) => Read | Promise<Read>
): Promise<
  Read | (Reading & { readonly absent: true }) | (Reading & { readonly unreadable: string })
> {
  let content: string;
  try {
    content = await readFile(path, "utf8");
  } catch (error) {
    return isErrnoException(error) && error.code === "ENOENT"
      ? { location: path, absent: true }
      : { location: path, unreadable: describeError(error) };
  }
  try {
    return await layout(content);
  } catch (error) {
    return { location: path, unreadable: describeError(error) };
  }
}
