/** Installs `name@version` under a prefix directory; rejects when it cannot. */
export interface NpmInstaller {
  install(spec: string, prefix: string): Promise<void>;
}
