export interface CommandRunner {
  run(argv: string[]): Promise<number>;
}

export interface Pause {
  untilEnter(): Promise<void>;
}
