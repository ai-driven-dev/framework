# Section conventions

A section is one part a profile declares; the keys are `ProfileSections` in `domain/profile.ts`.

## Class shape

- One class per file in `domain/sections/`, named `<kebab-name>-section.ts`, class name ending in `Section` (`SkillsSection`).
- The constructor takes one params object, never positional arguments.
- State, when held, is private (`#params`) and read through methods.
- A method is a path builder, a resolver or a predicate: short, with no side effect.
- An invalid params combination throws `CapabilityConfigError` (`contexts/tools/contract/errors/tools.error.ts`), as `SkillsSection` does.

## Exceptions

| Section | Shape |
| --- | --- |
| `layout`, `manifest` | plain data from `nativeLayout`, `flatPlacement` and `manifestSection`; see `plugin-sections.md` |
| `mcp`, `hooks` | parts and delivery types (`McpConfigPart`, `HooksConfigPart`, `HooksDelivery`) |
