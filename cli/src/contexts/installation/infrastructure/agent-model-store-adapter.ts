import { join } from "node:path";
import { errorMessage } from "../../../shared/domain/describe-error.js";
import { tryParseJson } from "../../../shared/domain/reading/json-file.js";
import type { FileReader } from "../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../shared/ports/file-writer.js";
import type { TierOverrides } from "../../tools/contract/tool-profile.js";
import type {
  AgentChoices,
  AgentModelStore,
  AgentOverrides,
  AgentProviders,
  MainModels,
} from "../ports/agent-model-store.js";

/** A host's provider with the tier models over its preset: one entry, so one write keeps them in step. */
interface SavedChoice {
  readonly provider: string;
  readonly overrides: TierOverrides;
}

/** A missing file reads as empty; an empty one is deleted rather than written. */
export class AgentModelStoreAdapter implements AgentModelStore {
  constructor(
    private readonly fs: FileReader & FileWriter,
    private readonly userConfigDir: () => string
  ) {}

  async loadChoices(): Promise<AgentChoices> {
    const saved = await this.read<Record<string, string | null | SavedChoice>>(
      join(this.userConfigDir(), "agent-models.json")
    );
    const providers: AgentProviders = {};
    const overrides: AgentOverrides = {};
    for (const [host, entry] of Object.entries(saved)) {
      providers[host] = typeof entry === "object" && entry !== null ? entry.provider : entry;
      if (typeof entry === "object" && entry !== null) overrides[host] = entry.overrides;
    }
    return { providers, overrides };
  }

  saveChoices({ providers, overrides }: AgentChoices): Promise<void> {
    const saved: Record<string, string | null | SavedChoice> = {};
    for (const [host, provider] of Object.entries(providers)) {
      const tiers = overrides[host];
      saved[host] =
        provider === null || provider === undefined || tiers === undefined
          ? (provider ?? null)
          : { provider, overrides: tiers };
    }
    return this.write(join(this.userConfigDir(), "agent-models.json"), saved);
  }

  loadMainModels(): Promise<MainModels> {
    return this.read(join(this.userConfigDir(), "main-model.json"));
  }

  saveMainModels(models: MainModels): Promise<void> {
    return this.write(join(this.userConfigDir(), "main-model.json"), models);
  }

  private async read<T extends object>(path: string): Promise<T> {
    if (!(await this.fs.fileExists(path))) return {} as T;
    const json = tryParseJson(await this.fs.readFile(path));
    if (!json.ok) throw new Error(`${path} is not valid JSON: ${errorMessage(json.error)}`);
    const parsed = json.value;
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new Error(`${path} must contain a JSON object.`);
    }
    return parsed as T;
  }

  private async write(path: string, value: object): Promise<void> {
    if (Object.keys(value).length > 0) {
      await this.fs.writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
    } else if (await this.fs.fileExists(path)) {
      await this.fs.deleteFile(path);
    }
  }
}
