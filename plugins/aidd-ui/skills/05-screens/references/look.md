# Look

Look at each render before the person sees it.

## Capture

Run `node <engine> look <render.html>…`, per [engine](engine.md).

- It gives one PNG per render and width, outside the project.
- Capture only the screens this change reached, not every page.
- Only you open these captures. Never hand one to the person.
- Pages must be under `aidd_docs/ui/`.
- A capture shows the top 1600 px: a state below it is not missing.
- A capture wider than asked is no defect. Say nothing.
- If the states share one page, read each one in the capture.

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

## Failed capture, no browser

Say so once, in plain words.

- Say you could not look at the page yourself.

- Ask the person to open the page and say what looks wrong.
- Fix what they name, then go on.
