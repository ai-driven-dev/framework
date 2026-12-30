const fs = require("node:fs");
const path = require("node:path");

const NEWLINE = "\n".charCodeAt(0);
// The tail is read back this many bytes at a time to find its last newline.
const TAIL_CHUNK_BYTES = 4096;

/** With `dropTornTail` a torn tail is cut, not closed: its reader takes a closed one for damage. */
function appendRecord(file, record, { dropTornTail = false } = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let prefix = "";
  let fd;
  try {
    fd = fs.openSync(file, "r+");
  } catch {
    // no file yet
  }
  if (fd !== undefined) {
    try {
      const size = fs.fstatSync(fd).size;
      if (size > 0) {
        const last = Buffer.alloc(1);
        fs.readSync(fd, last, 0, 1, size - 1);
        if (last[0] !== NEWLINE) {
          if (dropTornTail) fs.ftruncateSync(fd, lengthThroughLastNewline(fd, size));
          else prefix = "\n";
        }
      }
    } finally {
      fs.closeSync(fd);
    }
  }
  fs.appendFileSync(file, `${prefix}${JSON.stringify(record)}\n`);
}

/** The length of the file up to and including its last newline; 0 when it has none. */
function lengthThroughLastNewline(fd, size) {
  const chunk = Buffer.alloc(TAIL_CHUNK_BYTES);
  for (let end = size; end > 0; end -= chunk.length) {
    const start = Math.max(0, end - chunk.length);
    const read = fs.readSync(fd, chunk, 0, end - start, start);
    const at = chunk.subarray(0, read).lastIndexOf(NEWLINE);
    if (at !== -1) return start + at + 1;
  }
  return 0;
}

module.exports = { appendRecord };
