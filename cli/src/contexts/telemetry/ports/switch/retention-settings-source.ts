/** The settings files that say how long a tool keeps its transcripts, read and never written. */
export interface RetentionSettingsSource {
  /** Project local, project shared, then user's: Claude Code's rank; `null` for one not there. */
  texts(root: string): Promise<readonly (string | null)[]>;
}
