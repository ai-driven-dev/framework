import type { GitCatalogRefForm } from "../../contract/native-registration-spec.js";

/** A Git catalog and the ref a host is to pin it at. */
export interface GitCatalogSource {
  readonly url: string;
  readonly ref: string;
}

/** What follows `plugin marketplace add` to add the catalog at its ref, spelled as the host reads it. */
export function gitCatalogAddArguments(
  source: GitCatalogSource,
  form: GitCatalogRefForm
): readonly string[] {
  return form.form === "url-fragment"
    ? [`${source.url}#${source.ref}`]
    : [source.url, form.flag, source.ref];
}
