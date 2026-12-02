/** The settings files that say how long a tool keeps its transcripts, read and never written. */
export interface RetentionSettingsSource {
  /** `null` for one that is not there. */
  texts(root: string): Promise<readonly (string | null)[]>;
}
