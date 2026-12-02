/** What the kanban commands need from their host CLI; the kanban source never imports a host module. */
export interface KanbanOutput {
  print(message: string): void;
}

export interface KanbanCommandDeps {
  /** Name of the directory holding the task documents, relative to the project path. */
  docsDirectoryName: string;
  output: KanbanOutput;
  /** Called with anything the command action throws, so the host owns how failures surface. */
  onError(error: unknown): void;
}
