/** The project files a flat build shares with the person, read and written keeping their part. */
export interface ConfigFiles {
  /** The file as JSON, comments allowed; a file that does not parse is refused by name. */
  readConfigFile(path: string): Promise<string>;
  /** Writes `content`, in the file's own format, over what is there, keeping its comments. */
  writeConfigText(path: string, content: string): Promise<void>;
}
