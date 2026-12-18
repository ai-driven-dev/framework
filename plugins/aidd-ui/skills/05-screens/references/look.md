# Look

Look at each render before the person sees it.

## Browser

Find Chrome, Chromium or Edge on the machine.

- Never start a local server: the host may block it.
- The render links `tokens.css` by a relative path, so `file://` is enough.

## Capture

Take one screenshot per state and per width, into a folder under the system's temp folder, never inside the project.

- Widths: 390 for mobile, 1280 for desktop.
- A capture wider than asked is no defect. Say nothing.
- The page's width switch shows the phone.
- Only you open these captures. Never hand one to the person.
- Command, with the absolute path of the render:

```
"<browser>" --headless=new --hide-scrollbars --screenshot=<png> --window-size=390,844 file://<abs path>
```

- On macOS, `<browser>` is `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`.
- A line about a display link in the output is harmless.
- Use a window tall enough to show the whole state.
- If the states share one page, read each one in the capture.

## Load

A browser left running slows the whole machine.

- Run captures in turn, each ending before the next starts.
- Never background a capture with `&`, nor loop in parallel.
- Run each capture under `timeout 30`, or `perl -e 'alarm 30; exec @ARGV'` where `timeout` is missing, as on macOS.
- Kill the browser process after each one that did not exit.
- Capture only the screens this change reached, not every page.

## Read

Open each screenshot. Fix what reads badly, then capture again.

- The layout holds at both widths.
- Squint at it: the main element, then the second, then each group read in that order.
- One primary action stands out.
- Spacing groups: tight inside a group, wider between groups, more above a heading than below it.
- No text wraps awkwardly: a badge or button stays on one line.
- Lines of text stay under about 75 characters.
- Cards line up in a grid, with the same height.
- Never a card inside a card, nor a card where spacing alone would group.
- The brand's accent marks the primary action and where the person is. A state colour shows only a state.
- A missing image keeps its slot, with a neutral placeholder.
- Never an emoji or a text symbol standing in for an icon or an image.
- Each state shows.
- A page that is blank or unstyled is a failure: fix it.

## No browser

Say so once, in plain words.

- Say you could not look at the page yourself.

- Ask the person to open the page and say what looks wrong.
- Fix what they name, then go on.
