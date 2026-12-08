import type { BuiltCatalogs, HostedCatalog } from "../../contract/built-catalogs.js";
import type { ClaimsView } from "../../contract/claims-view.js";
import { judgeRegistration } from "../../domain/policy/registration-policy.js";
import { recordedMarketplaces } from "../../domain/record/registration-record.js";
import { registerMarketplace, registrationOf } from "./marketplace/register-marketplace.js";
import { registerHostedMarketplace } from "./marketplace/switch-catalog.js";
import { nativeCatalogProof } from "./native-catalog-proof.js";
import type { RegisteredMarketplace } from "./registration-outcome.js";
import type { RegistrationRun, RegistrationSubject } from "./registration-run.js";

/** Every marketplace a run knows, how each is built, and what this project recorded earlier. */
export interface SettleRequest<M extends RegistrationSubject> {
  readonly marketplaces: readonly M[];
  readonly claims: ClaimsView;
  readonly build: BuiltCatalogs<M>;
}

export interface SettledMarketplaces {
  readonly marketplaces: readonly RegisteredMarketplace[];
  readonly preservedMarketplaces: readonly RegisteredMarketplace[];
  readonly catalogClaims: readonly RegisteredMarketplace[];
  readonly addedHostNames: ReadonlySet<string>;
  /** A marketplace whose build failed was warned about and left unregistered this run. */
  readonly buildFailed: boolean;
}

interface Settling {
  readonly marketplaces: RegisteredMarketplace[];
  readonly preservedMarketplaces: RegisteredMarketplace[];
  readonly catalogClaims: RegisteredMarketplace[];
  readonly addedHostNames: Set<string>;
  buildFailed: boolean;
}

interface Scene<M extends RegistrationSubject> {
  readonly build: BuiltCatalogs<M>;
  readonly recorded: readonly RegisteredMarketplace[] | undefined;
  readonly settling: Settling;
}

// Every marketplace, not only those a plugin points at: declaring is not installing (measured).
export async function settleMarketplaces<M extends RegistrationSubject>(
  run: RegistrationRun,
  request: SettleRequest<M>
): Promise<SettledMarketplaces> {
  const settling: Settling = {
    marketplaces: [],
    preservedMarketplaces: [],
    catalogClaims: [],
    addedHostNames: new Set(),
    buildFailed: false,
  };
  const scene = {
    build: request.build,
    recorded: recordedMarketplaces(request.claims.recorded),
    settling,
  };
  for (const marketplace of request.marketplaces) await settleOne(run, marketplace, scene);
  return settling;
}

async function settleOne<M extends RegistrationSubject>(
  run: RegistrationRun,
  marketplace: M,
  scene: Scene<M>
): Promise<void> {
  const { settling } = scene;
  const location = await scene.build(marketplace, () => heldHostedCatalog(run, marketplace.name));
  if (location === null) settling.buildFailed = true;
  else {
    const claim =
      typeof location === "string"
        ? await registerMarketplace(run, {
            marketplace,
            builtDir: location,
            catalogClaims: settling.catalogClaims,
          })
        : await registerHostedMarketplace(run, { marketplace, hosted: location });
    if (claim !== undefined)
      return keepClaim(settling, registrationOf(marketplace.name, claim), claim);
  }
  await keepEarlier(run, marketplace.name, scene);
}

/** The Git catalog and ref the host holds under `name`, when it holds one at a known ref. */
async function heldHostedCatalog(
  run: RegistrationRun,
  name: string
): Promise<HostedCatalog | undefined> {
  const held = (await run.hosts.sources?.read(run.projectRoot))?.entries?.get(name);
  return held?.kind === "git" && held.ref !== undefined
    ? { url: held.source, ref: held.ref }
    : undefined;
}

function keepClaim(
  settling: Settling,
  entry: RegisteredMarketplace,
  claim: { readonly hostName: string; readonly addedThisRun?: true }
): void {
  settling.marketplaces.push(entry);
  settling.catalogClaims.push(entry);
  if (claim.addedThisRun === true) settling.addedHostNames.add(claim.hostName);
}

/** A marketplace this run did not register keeps what is recorded, unless the host refuses it. */
async function keepEarlier<M extends RegistrationSubject>(
  run: RegistrationRun,
  alias: string,
  scene: Scene<M>
): Promise<void> {
  const earlier = scene.recorded?.find((m) => m.alias === alias);
  if (earlier === undefined) return;
  const proof = await nativeCatalogProof(run, earlier.hostName);
  const proceeds = judgeRegistration({ intent: "register", ...proof }).outcome === "proceed";
  const { marketplaces, preservedMarketplaces } = scene.settling;
  (proceeds ? marketplaces : preservedMarketplaces).push(earlier);
}
