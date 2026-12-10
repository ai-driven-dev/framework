---
status: pending
---

<!-- Replace every `{{...}}` with its content, or omit the section, and delete every comment; never add, rename, or reorder one. -->

# Instruction: {{title}}

## Architecture projection

> Tree of the modules touched from the project root, folders only, each once, with its responsibility. ✅ new · ✏️ changed · ❌ removed

```txt
.
└── {{module/}} {{mark}}  {{what it becomes responsible for}}
```

## Wireframe

<!-- UI phase only, drawn per [wireframe conventions](../references/wireframe-conventions.md); omit the section otherwise. -->

```txt
{{the confirmed wireframe}}
```

## Tasks to do

### `{{number}})` {{behaviour change}}

> {{module}}: {{one-line intent}}

## Test Scope

<!-- One row per behaviour to prove, each once, mapped to its task, each known failure trigger included; observed by its actor only (a user role, a browser journey, an API or CLI caller), never a test layer. -->

| Task | Behaviour to prove      | Observed by   |
| ---- | ----------------------- | ------------- |
| 1    | {{observable behaviour}} | {{actor}} |
