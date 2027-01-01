# aidd-ui limits

> For: maintainers and hook authors. What the aidd-ui engine and its hook do not cover. What a user meets: [plugin README](../../plugins/aidd-ui/README.md#limits).

## Showcase and review

- The showcase's frames are not sandboxed, but a journey's thumbnails: a render runs as written, with its page's access to the review and the verdicts it stores.
- `showcase` does not run `validate`. A record whose id is not its file name, or is another record's, gets a wrong or shared page, and an id written as a list stops it with a stack trace. An id naming a folder makes it refuse. `validate` names all three (R4).
- A set page is a file to open, with no server. Its feedback is copied and pasted in the chat, in any browser.
- A render shows a variant or state when its text holds the attribute; native behaviour (focus, validity) no render shows.
- `look` reads only pages under `aidd_docs/ui/`. No test runs it on Windows, nor `compare`.
- `compare` draws the base theme at the capture's pixel size: a capture taken at a device scale above 1, or in another theme, is compared to another layout.

## Accessibility

- The focus colour is the tokens named `color.focus…`: one named otherwise, such as `ring`, is not judged. Several are one ring, which passes a ground when one of them shows on it. A pale border is never an error, as it may be decoration: the showcase grades it.
- A target is read from the height and width of its own rule: a side left undeclared, set by its padding or by two rules, is not checked. The exceptions of the standard, such as a link in a sentence, are not read.
- A name is looked for on `<button>` and on `<a href>`: an element given a `role`, and a field without a label, are not checked.

## Records

- A journey step may name an existing screen without a wireframe, and a screen without a `wireframe` key only warns. A wireframe or screen stays `proposed` until its review.
- A screen that lists no component only warns (R20), and the rule reads the list, never the render: a screen may list a component and not draw it.
- `bump` migrates no history table from before its Fingerprint column: such a table gets rows one cell longer than its header.
- A validated element's fingerprint covers its record, render, asset file and the resolved value of each token it uses: adding or removing a theme, platform or breakpoint changes it for every element using a token, and so does a checkout that changes an asset's line ends.

## Design tools

- A `design` link is read from the record, never opened: a page changed or deleted in its tool is not seen. Its version is what the person said it shows.

## Hook

- The hook never holds the turn on an error the turn did not produce. A write only notes the lines it added or changed and reports nothing; an error in another file waits for `validate`. Stop asks once for the errors on the lines the turn changed, never one with no line (a missing section, a token): `validate` holds those.
- New means absent from the errors the project held at the session's start or the last turn's end. An error made by hand between two turns counts as new for the next one, asked only if that turn changes its line. A code file joins the baseline at the end of the first turn that writes it: until then an error made by hand in it is not reported, and a whole-file write to it that does not say what it replaced holds nothing. A session started before the plugin has no baseline: nothing of another file is reported.
- Stop tells the person, once and never the model, of an element validated in a turn that did not propose it: a verdict answers a proposal, so it comes a turn later. The turn still ends and nothing is undone. A rename, a restore or a pull reads the same, so the line asks to check, not to fix. An element raised then judged in one turn, and a verdict added to a review that stood, are not told.
- A shell write the hook does not know is not seen; it knows redirections, `tee`, `sed -i`, `mv`, `cp`, `rm`, `touch`, `mkdir`, `patch`, `git apply`, `checkout`, `restore` and the engine.
- The hook never judges a reply. Plain words and waiting for the person are the skills' prose: no code holds either, and an answer given with no skill loaded follows neither.
- Cursor: the stop is proven on a payload, not in `-p`. `codex exec` runs no hook unless given `--dangerously-bypass-hook-trust`.

## Code

- In a git repository the code is the files git does not ignore under a code root, untracked ones included; outside one, every file under it is read, its dependencies and builds too. A dot file or folder under a code root (`.env.example`, `.storybook/`) is never read.
- The hook reads the text only of the code files the session wrote; `validate` reads all of it. A shell write names no file, so the code files it changed are read only once another write names them.
- A palette constant in code (`Colors.blue`, `UIColor.systemBlue`) is a name, as a token is: no colour check finds it. A storyboard's `<color red=…>` is not read either.
- The colour debt only grows: the engine never lowers a count, so a literal fixed leaves room for a new one until the file is edited by hand. A moved or renamed code file loses its debt, a code root added later has none, and a deleted `code-debt.json` is never written again.
- The audit names a control a person cannot hear (an icon with no label) only in the files it reads, by judgment: the project's own types or linter hold it, as a required `accessibilityLabel` does.

## Tokens

- A key several exports of a script share takes its export's name, so adding such an export renames tokens.
- Overlapping breakpoint queries cascade in the stylesheet: at a width two match, the later keeps a token the earlier alone redefines.
- C10 names each value of the code's token files (`code-tokens`) that is no longer the design system's, until the code follows. A token or context the code's files do not hold, and an `@media` block matching no breakpoint, are not compared.

## Handoff

- A screen or component no code link names reads as to create, even when its code exists. A Load cell is the bullet's own words: the engine never runs it, and a `|` in it breaks the table.
- `ui.md` holds one code row per screen or component, whatever platforms the project declares: code linked on one platform reads as current for all of them.
