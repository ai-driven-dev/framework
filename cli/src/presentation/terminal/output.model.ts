export interface Output {
  debug(message: string, cause?: unknown): void;
  info(message: string): void;
  warn(message: string, cause?: unknown): void;
  print(message: string): void;
  success(message: string): void;
  error(message: string): void;
  exit(code: number): never;
}
