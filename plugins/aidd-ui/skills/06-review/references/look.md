# Look

See a page the way the person will, before you give it.

| Topic | Rule |
| --- | --- |
| tool | Chrome, Chromium or Edge, headless, found on the machine |
| address | `file://` and the absolute path of the page |
| server | Never start one: no `http.server`, no `serve`. The host may block it |
| output | One PNG per width, in a folder under the system's temp folder, never inside the project |
| widths | 390 and 1280 |
| command | `"<browser>" --headless=new --hide-scrollbars --screenshot=<png> --window-size=<w>,<h> file://<path>` |
| order | Capture in turn: wait for each to end. No `&`, no parallel batch |
| limit | Run each capture under `timeout 30`, or `perl -e 'alarm 30; exec @ARGV'` where `timeout` is missing, as on macOS |
| cleanup | Kill any browser left running after a capture |
| scope | Only the pages under review now, or changed since the last round. Never all of them |
| audience | The PNGs are for your own eyes. Never give their path to the person |
| blank or unstyled page | Report it. Do not give the page |
| no browser | Say so once. Ask the person to open the page and name what looks wrong |

Open each PNG. Do not describe a page you did not see.
