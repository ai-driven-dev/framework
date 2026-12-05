import { existsSync } from "node:fs";
import { mkdtemp, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GitCloner } from "../../../../src/contexts/distribution/infrastructure/git-cloner-adapter.js";
import { sandboxGitRunner } from "../../../shared/testing/git-sandbox.builder.js";
import { removeTree } from "../../../shared/testing/remove-tree.builder.js";

/** What a smart http remote answers for a repository with no ref: git is then satisfied, and a
 * credential it was given is one it approves, which is when a helper stores it. */
const EMPTY_REPOSITORY = [
  pktLine("# service=git-upload-pack\n"),
  "0000",
  pktLine("0000000000000000000000000000000000000000 capabilities^{}\0agent=test\n"),
  "0000",
].join("");

function pktLine(text: string): string {
  return `${(text.length + 4).toString(16).padStart(4, "0")}${text}`;
}

let home: string;
let server: Server;
let port: number;

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "aidd-cloner-helper-"));
  await writeFile(join(home, ".gitconfig"), "[credential]\n\thelper = store\n");
  server = createServer((request, response) => {
    if (request.headers.authorization === undefined) {
      response.writeHead(401, { "WWW-Authenticate": 'Basic realm="remote"' });
      response.end();
      return;
    }
    response.writeHead(200, { "Content-Type": "application/x-git-upload-pack-advertisement" });
    response.end(EMPTY_REPOSITORY);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("no port");
  port = address.port;
});
afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  await removeTree(home);
});

/** The person's own configuration is the one under `home`, and the machine's is not read. */
const person = () =>
  new GitCloner(
    sandboxGitRunner({
      HOME: home,
      USERPROFILE: home,
      XDG_CONFIG_HOME: home,
      GIT_CONFIG_NOSYSTEM: "1",
    })
  );

describe("cloning with a token the CLI injected into the address", () => {
  it("never hands the token to the credential helper of the person", async () => {
    const displayUrl = `http://127.0.0.1:${port}/acme/repo.git`;
    const authUrl = `http://x-access-token:SECRET@127.0.0.1:${port}/acme/repo.git`;

    await person().cloneShallow({ authUrl, displayUrl, targetDir: join(home, "out") });

    expect(existsSync(join(home, ".git-credentials"))).toBe(false);
  });

  it("still lets the helper of the person answer for an address that carries no token", async () => {
    const url = `http://127.0.0.1:${port}/acme/repo.git`;
    await writeFile(join(home, ".git-credentials"), `http://me:mine@127.0.0.1:${port}\n`);
    let asked: string | undefined;
    server.on("request", (request) => {
      asked ??= request.headers.authorization;
    });

    await person().cloneShallow({ authUrl: url, displayUrl: url, targetDir: join(home, "out") });

    expect(asked).toBe(`Basic ${Buffer.from("me:mine").toString("base64")}`);
  });
});
