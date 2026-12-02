export interface InstallationScope {
  projectRoot: string;
  allowedIds: Set<string> | null;
}
