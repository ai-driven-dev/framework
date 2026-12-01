import type { AiToolId } from "../../../../shared/domain/tool.js";
import type { ExpectedPlugin, InstalledPlugin } from "../../domain/verify/install-proof.js";

/** What it takes to prove an install from a Git catalog: the tool's host, the catalog at a ref,
 * the name the host registers it under, and what must come out of it. */
export interface VerifyCatalogInstallRequest {
  readonly tool: AiToolId;
  readonly url: string;
  readonly ref: string;
  /** The name the host registers the catalog under: the catalog's own declared name. */
  readonly marketplace: string;
  readonly plugins: readonly ExpectedPlugin[];
  /** A remote the host reads as another one, so a rehearsal never reaches the real one. */
  readonly redirect?: { readonly from: string; readonly to: string };
}

/** The refs the host listed at the version the catalog declares. */
export interface CatalogInstallProof {
  readonly installed: readonly InstalledPlugin[];
}
