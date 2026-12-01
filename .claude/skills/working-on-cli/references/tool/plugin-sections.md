# Plugin sections

A tool says how it takes plugins with three sections: `layout` (a union on `mode`), `manifest` (native only) and `hooks` (how hooks are delivered). `domain/profile/plugin-answers.ts` composes them into the answers a caller asks, and `define-tool.ts` refuses a profile whose three disagree. The params are documented in `sections/layout-section.ts`, `sections/manifest-section.ts` and `sections/hooks-section.ts`; read them there.

## Agreement

| Layout | Manifest | Hooks delivery |
| --- | --- | --- |
| `native` | required | `plugin-file`, `project-merge` or `none` |
| `flat` | refused | `bridge`, `project-merge` with a `flat` part, or `none` |
| `unsupported` | refused | `none` |

## Hooks delivery

- `none` carries the reason the tool runs no plugin hook.

## Native activation

- Measure every verb and argument of `nativeActivation` against the real binary; the doc comments of `NativeActivationSpec` in `src/contexts/host-registration/contract/native-registration-spec.ts` say what each measurement found.
- Never add one by analogy with another tool.

## MCP namespacing

- A flat MCP merge prefixes every server key with the plugin name (`flatMcpKeyPrefix`, `shared/domain/materialization/flat-paths.ts`): two plugins declaring one server name would otherwise collide.
