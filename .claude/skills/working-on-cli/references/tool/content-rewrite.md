# Content rewrite

`linkSyntax: LinkSyntax` is declared by the profile (`domain/profile.ts`, `contract/tool-profile.ts`): an ordered list of `{ from, to }` rules, as data. Every markdown file that reaches a tool's tree is read through it by `toolLinks` and `applyLinkSyntax` (`translate/domain/rules/links.ts`, `shared/domain/materialization/link-syntax.ts`); any other file is carried byte for byte (`isProse` in `translate/domain/plugin-paths.ts`).

## Contract

- One direction, one list of rules, per tool; there is no reverse and no shared base.
- The CLI writes owned files from the canonical source and never reads a tool's tree back, so an inverse has no caller.

- `{{TOOLS}}/` without `@` replaces a directory prefix only, for frontmatter and prose.
- `@{{TOOLS}}/` resolves to a full installed path.

## The trap

- An identity rewrite looks the same as one that was forgotten, until a placeholder reaches a user's file verbatim.
- Prove a rewrite with a fixture that contains the placeholder, and assert the whole rewritten string.
- `tests/contexts/tools/domain/behaviours/copilot/copilot-content.model.unit.test.ts` is the model.
