/* Serves every bare repository under a root over Git's smart HTTP protocol, on 127.0.0.1 and a
 * free port, by handing each request to `git http-backend`. Hosts refuse `file://` and Git's dumb
 * HTTP, so a catalog a recording installs from has to be served this way.
 *
 * `node git-http-server.mjs <root> <portFile>`: writes the port to <portFile> once it listens. */
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createServer } from "node:http";

const [root, portFile] = process.argv.slice(2);
const HEADER_END = Buffer.from("\r\n\r\n");

/** Applies a CGI answer's header block to the response; the body follows it. */
function respondWithHeaders(res, block) {
  const headers = {};
  let status = 200;
  for (const line of block.split("\r\n")) {
    const [name, ...value] = line.split(": ");
    if (name === "Status") status = Number.parseInt(value.join(": "), 10);
    else headers[name] = value.join(": ");
  }
  res.writeHead(status, headers);
}

function serve(req, res) {
  const url = new URL(req.url, "http://127.0.0.1");
  const cgi = spawn("git", ["http-backend"], {
    env: {
      PATH: process.env.PATH,
      GIT_PROJECT_ROOT: root,
      GIT_HTTP_EXPORT_ALL: "1",
      REQUEST_METHOD: req.method,
      PATH_INFO: url.pathname,
      QUERY_STRING: url.search.slice(1),
      CONTENT_TYPE: req.headers["content-type"] ?? "",
      CONTENT_LENGTH: req.headers["content-length"] ?? "",
      HTTP_CONTENT_ENCODING: req.headers["content-encoding"] ?? "",
    },
  });
  req.pipe(cgi.stdin);
  let pending = Buffer.alloc(0);
  let headersSent = false;
  cgi.stdout.on("data", (chunk) => {
    if (headersSent) return void res.write(chunk);
    pending = Buffer.concat([pending, chunk]);
    const end = pending.indexOf(HEADER_END);
    if (end === -1) return;
    respondWithHeaders(res, pending.subarray(0, end).toString());
    res.write(pending.subarray(end + HEADER_END.length));
    headersSent = true;
  });
  cgi.stdout.on("end", () => res.end());
}

const server = createServer(serve);
server.listen(0, "127.0.0.1", () => writeFileSync(portFile, String(server.address().port)));
