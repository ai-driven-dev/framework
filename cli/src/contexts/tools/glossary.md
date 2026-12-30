# Tools glossary

The language of the `tools` context. A name in the code means what this page says.

| Term | Meaning | In the code |
| --- | --- | --- |
| Profile | The declaration of one tool the CLI targets, an AI assistant or an editor. Only the factory builds one; a caller asks it questions | `defineAiTool`, `defineIdeTool`, `ProfileBrand`, `composition/tool-profiles/<tool>.ts` |
| Profile as asked | What an outside caller sees of a profile: answers, never structure; readers outside `tools` name the sections they read, not the whole profile | `AiToolProfile`, `IdeToolProfile`, `contract/tool-profile.ts` |
| Catalog | The registered profiles, asked by id or walked in one of three orders, never mixed: registration order for help (`inHelpOrder`), the shared tool vocabulary's order for install, uninstall and listing (`idsInCanonicalOrder`), sorted by id for setup and doctor (`sortedIds`). Built once, handed to every use case | `ToolCatalog`, `RegisteredToolCatalog`, `wireTools` |
| Registration list | The one list of profiles the catalog is built from, held by the composition; a new tool adds its line | `REGISTERED_PROFILES` in `composition/tool-profiles/index.ts` |
| Contract | The only folder another context or presentation imports from `tools`: the answers, the catalog and the build contract | `contract/` |
| Section | One part a profile declares: agents, skills, commands, rules, mcp, hooks, layout, manifest or config. A missing one is a missing declaration | `ProfileSections`, `domain/sections/` |
| Plugin delivery | How a tool takes plugins, asked through methods. It comes in three kinds | `pluginAnswers`, `HooksDelivery` |
| Native delivery | The tool installs a plugin through its own plugin CLI | `nativeLayout`, `NativePluginAnswers` |
| Flat delivery | The tool has the plugin's files injected into the project tree | `flatPlacement`, `FlatPluginAnswers` |
| Unsupported delivery | The tool takes no plugin | `LayoutSection` (mode unsupported), `UnsupportedPluginAnswers` |
| Build contract | What `aidd translate` needs of a tool to build its distribution: one artifact-symmetric declaration per build mode, read by translate's disk sink | `ToolBuildContract`, `contract/build-contract.ts` |
| Flat layout | Where a flat plugin's files land and how its hooks are loaded | `FlatLayout`, `FlatSkillLayout` |
| Conformance | The checks every registered profile must pass, run over the registration list, so a new tool is checked without a test of its own | `PROFILE_CHECKS`, `PROFILE_FILE_CHECKS`, `tests/contexts/tools/testing/` |
| Catalog format | How a tool's marketplace build writes the plugins of its catalog (a typed source, a name under a plugin root, or a local path), declared with its unattended Git catalog so a published catalog is read as it was written | `CatalogFormat`, `UnattendedGitCatalog` |
