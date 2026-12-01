export function serveGitCatalog(options: {
  work: string;
  writeRelease: (dir: string, version: string) => void;
}): { url: string; stop(): void };
