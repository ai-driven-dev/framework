# Changelog

## [0.6.0](https://github.com/ai-driven-dev/framework/compare/aidd-telemetry-v0.5.0...aidd-telemetry-v0.6.0) (2026-11-30)


### Features

* **cli:** let a plugin hook refuse a file write on every host ([#1370](https://github.com/ai-driven-dev/framework/issues/1370)) ([5e6fd25](https://github.com/ai-driven-dev/framework/commit/5e6fd2589e3cb2ef8f4768b215cf60a1d7987839))


### Miscellaneous

* **aidd-ui:** merge next into the compare page branch ([f20b663](https://github.com/ai-driven-dev/framework/commit/f20b663ab54c538cd963e34f45992ade5d0b835f))
* **aidd-ui:** merge the compare page branch, next included, into the screens branch ([bd32580](https://github.com/ai-driven-dev/framework/commit/bd3258044c50cf203c2c1dbedeb41f68a423058c))


### Documentation

* say per host whether a hook's person message reaches the person ([#1399](https://github.com/ai-driven-dev/framework/issues/1399)) ([5a4f63e](https://github.com/ai-driven-dev/framework/commit/5a4f63ee35e2da644f9999420e9409c833eb9c38))


### Refactoring

* **cli:** one owner for each rule, helper and adapter part after the merge wave ([#1398](https://github.com/ai-driven-dev/framework/issues/1398)) ([31034ca](https://github.com/ai-driven-dev/framework/commit/31034cacaebfd7369f78d422f9a545399992ef58))
* **hooks:** one owner for the hooks state folder ([#1392](https://github.com/ai-driven-dev/framework/issues/1392)) ([dee7be2](https://github.com/ai-driven-dev/framework/commit/dee7be204055174a136d48d9511cec8d8fbd3a8e))
* **telemetry:** leave no equivalent or unreached branch behind ([#1439](https://github.com/ai-driven-dev/framework/issues/1439)) ([dbeeada](https://github.com/ai-driven-dev/framework/commit/dbeeada435783e942c3f0871c1a744fdd624ff01))

## [0.5.0](https://github.com/ai-driven-dev/framework/compare/aidd-telemetry-v0.4.0...aidd-telemetry-v0.5.0) (2026-11-13)


### Features

* **aidd-context:** lint memory files and hand a write's own errors back to the model ([2e808b6](https://github.com/ai-driven-dev/framework/commit/2e808b6444aa7872383630a55d794d3dc8a41b9a))
* **cli:** host events carry the text each write put in a file ([810c8a1](https://github.com/ai-driven-dev/framework/commit/810c8a1d9f7b7f2839b689f681366345e0e40fdd))
* **cli:** one host adapter per tool, placed at build time ([7fa8e6b](https://github.com/ai-driven-dev/framework/commit/7fa8e6b364f7f9ed45e4bf6ad1e330849f5679dc))


### Bug Fixes

* **aidd-context:** blame a write only for the lines it changed, and leave missing files to check ([325935e](https://github.com/ai-driven-dev/framework/commit/325935e046da711b7eff944c8e5e0dbf01989cee))
* **aidd-context:** report only what a shell write wrote, and list .cjs hooks ([4b1c773](https://github.com/ai-driven-dev/framework/commit/4b1c773eb8e128c350210715693aae2dd3582c57)), closes [#1141](https://github.com/ai-driven-dev/framework/issues/1141)
* **aidd-context:** ship the host adapter only to plugins whose hooks read it ([08807a7](https://github.com/ai-driven-dev/framework/commit/08807a73200413cf26e27014ad6cbac71720d247))
* **cli:** host adapters ask once at stop and keep cwd at the session root ([153abbe](https://github.com/ai-driven-dev/framework/commit/153abbef90694211e12e02552b5603e6bfdb9670))
* **framework:** name lifecycle hooks ([bb9f73d](https://github.com/ai-driven-dev/framework/commit/bb9f73ddaa337eecbb0758ddf430e11dc8ad9f55))
* name lifecycle hooks in Codex ([3a2142e](https://github.com/ai-driven-dev/framework/commit/3a2142eec9907052fe438fbdbeae0d510c487d62))
* **telemetry:** clarify the Claude session hook ([59ab097](https://github.com/ai-driven-dev/framework/commit/59ab0979fe1a96073028f7ba73d36697272e367b))


### Documentation

* rewrite the documentation set by audience ([#1131](https://github.com/ai-driven-dev/framework/issues/1131)) ([b90bffa](https://github.com/ai-driven-dev/framework/commit/b90bffada166c69f4e3952dd5e56abfcad540264))

## [0.4.0](https://github.com/ai-driven-dev/framework/compare/aidd-telemetry-v0.3.0...aidd-telemetry-v0.4.0) (2026-10-26)


### Features

* **telemetry:** ask a codex tui session for its task ([#1058](https://github.com/ai-driven-dev/framework/issues/1058)) ([c338b19](https://github.com/ai-driven-dev/framework/commit/c338b195464abaa7a872e46f652b7afac4251cea))
* **telemetry:** measure codex from its own session files ([#1057](https://github.com/ai-driven-dev/framework/issues/1057)) ([e8aabe0](https://github.com/ai-driven-dev/framework/commit/e8aabe0e6fc224c9fa1e3f6ee6a8d51b0bf0ed4a))
* **telemetry:** report envelope v2 keeps the figures apart from the run ([#1048](https://github.com/ai-driven-dev/framework/issues/1048)) ([940e8e3](https://github.com/ai-driven-dev/framework/commit/940e8e36517c153b320b8496093650770859e253))
* **telemetry:** split and filter the report by tool ([#1064](https://github.com/ai-driven-dev/framework/issues/1064)) ([78938c9](https://github.com/ai-driven-dev/framework/commit/78938c9c4a47e590daf3368d12d6c9f0eb98e172))


### Bug Fixes

* **telemetry:** bind a branch only by the command's own declaration ([#1045](https://github.com/ai-driven-dev/framework/issues/1045)) ([8f1b968](https://github.com/ai-driven-dev/framework/commit/8f1b96864ecaa0f7bbcb004c2eeafb9328e84997))
* **telemetry:** nothing measured is lost silently ([#1046](https://github.com/ai-driven-dev/framework/issues/1046)) ([1202ff5](https://github.com/ai-driven-dev/framework/commit/1202ff53ca9c9f8922a2bffa67f30d58d9406c6f))
* **telemetry:** small defects the R1 audit reproduced ([#1055](https://github.com/ai-driven-dev/framework/issues/1055)) ([5a46c34](https://github.com/ai-driven-dev/framework/commit/5a46c344c02602128ad2cd1cb91f48d20b35009f))
* **telemetry:** the simplest true rule for a call with no request id ([#1054](https://github.com/ai-driven-dev/framework/issues/1054)) ([856a8b3](https://github.com/ai-driven-dev/framework/commit/856a8b38ec1f08af05de9c9fe3d40423db5f5d48))


### Miscellaneous

* **telemetry:** clean up what the R1 work left behind ([#1053](https://github.com/ai-driven-dev/framework/issues/1053)) ([7876341](https://github.com/ai-driven-dev/framework/commit/7876341520f955abb994787e63733f0723291809))

## [0.3.0](https://github.com/ai-driven-dev/framework/compare/aidd-telemetry-v0.2.1...aidd-telemetry-v0.3.0) (2026-10-16)


### ⚠ BREAKING CHANGES

* the aidd telemetry commands, the aidd-telemetry hooks and skills, backlog-link.json and the AIDD-Session-Id commit trailer are removed; measurement returns, for Claude Code first, later on this branch.

### Features

* **telemetry:** ask who is measured at opt-in ([#1034](https://github.com/ai-driven-dev/framework/issues/1034)) ([06dbb98](https://github.com/ai-driven-dev/framework/commit/06dbb980e2041267c3c20c8c4d236a63208213d6))
* **telemetry:** deterministic claude code token measurement, release 1 ([#993](https://github.com/ai-driven-dev/framework/issues/993)) ([0a103e6](https://github.com/ai-driven-dev/framework/commit/0a103e6725cd9619a861d1ec3136b7534edabae3))
* **telemetry:** filter the report by task, ticket, person and more ([#1033](https://github.com/ai-driven-dev/framework/issues/1033)) ([7084a88](https://github.com/ai-driven-dev/framework/commit/7084a88c009dca9fa422101dff789d410c9ec476))


### Bug Fixes

* **cli:** preserve noninteractive git fetches with simple-git v4 ([4ffbc0a](https://github.com/ai-driven-dev/framework/commit/4ffbc0a2f96a679b403d5eaa3f9c74c36bc5138e))
* **cli:** restore OpenCode plugins and verify Kilo runtime hooks ([#971](https://github.com/ai-driven-dev/framework/issues/971)) ([12777d0](https://github.com/ai-driven-dev/framework/commit/12777d03808cee29f611e18d3816ae62ebc5c969))


### Performance

* **telemetry:** a report reads its period, not the whole history ([#1032](https://github.com/ai-driven-dev/framework/issues/1032)) ([ae8705f](https://github.com/ai-driven-dev/framework/commit/ae8705f761671478bed9c66a1884fe8a2870e3e4))


### Documentation

* delete the cost-report and metrics contracts and aidd_docs/runs/, rewrite ([0a103e6](https://github.com/ai-driven-dev/framework/commit/0a103e6725cd9619a861d1ec3136b7534edabae3))

## [0.2.1](https://github.com/ai-driven-dev/framework/compare/aidd-telemetry-v0.2.0...aidd-telemetry-v0.2.1) (2026-09-24)


### Bug Fixes

* **telemetry:** opencode reads journal.cjs where the build puts it ([#812](https://github.com/ai-driven-dev/framework/issues/812)) ([ebd7fe9](https://github.com/ai-driven-dev/framework/commit/ebd7fe9d5f38178f01947579f9ee509d08506b8e))
* **telemetry:** resolve the repository from the host, not from payload.cwd ([#892](https://github.com/ai-driven-dev/framework/issues/892)) ([949642d](https://github.com/ai-driven-dev/framework/commit/949642dabda967cb94a3f8e2d9723899d1ed0612)), closes [#859](https://github.com/ai-driven-dev/framework/issues/859)


### Documentation

* **telemetry:** the README says what 00-init runs and what OpenCode cannot ([#871](https://github.com/ai-driven-dev/framework/issues/871)) ([83b0246](https://github.com/ai-driven-dev/framework/commit/83b0246e532d3f76491baabbc8b0b266f00e3590))

## [0.2.0](https://github.com/ai-driven-dev/framework/compare/aidd-telemetry-v0.1.0...aidd-telemetry-v0.2.0) (2026-09-09)


### Features

* **cli:** one shared framework source per machine, user scope and session telemetry ([#795](https://github.com/ai-driven-dev/framework/issues/795)) ([95bdbbc](https://github.com/ai-driven-dev/framework/commit/95bdbbc3328262b72f5fd2b8034bc9630bf02e2f))
* **cli:** the report answers the same from anywhere, and says how it knows ([#754](https://github.com/ai-driven-dev/framework/issues/754)) ([87af185](https://github.com/ai-driven-dev/framework/commit/87af18511a8dedf5e91f0099adda0bbde80dfbf7))
* **framework:** measurement that works on five tools, each proven by a session that ran ([#706](https://github.com/ai-driven-dev/framework/issues/706)) ([627408f](https://github.com/ai-driven-dev/framework/commit/627408fba964b30d22b57fc99241083da1e0f294))
* **telemetry:** a flow the tool named is a flow ([#768](https://github.com/ai-driven-dev/framework/issues/768)) ([37a6b2c](https://github.com/ai-driven-dev/framework/commit/37a6b2ce42bd598557baee8e41b8b9d8e98cda2d))
* **telemetry:** a prompt is an axis, and the only one complete by construction ([#757](https://github.com/ai-driven-dev/framework/issues/757)) ([18ed39b](https://github.com/ai-driven-dev/framework/commit/18ed39ba3fe87fd115e77acf88b1c4e56c6de70d))
* **telemetry:** a skill says when it is done, because nothing else can ([#756](https://github.com/ai-driven-dev/framework/issues/756)) ([cf66c22](https://github.com/ai-driven-dev/framework/commit/cf66c22856d3b00ad9ecc69582ad7b37f93e4401))


### Bug Fixes

* **cli:** a journal states the schema it was written in, and the reader reads it ([#776](https://github.com/ai-driven-dev/framework/issues/776)) ([5788ad8](https://github.com/ai-driven-dev/framework/commit/5788ad885958130cea4b7a2151bbdea75e03522d))
* **cli:** check says whether the host will load what aidd installed ([#748](https://github.com/ai-driven-dev/framework/issues/748)) ([919aee3](https://github.com/ai-driven-dev/framework/commit/919aee3004c5ad33bb6cca8726a1c26aebc2aad4))
* **cli:** the commit trailer survives a hook another tool regenerates, and check says whether it did ([#749](https://github.com/ai-driven-dev/framework/issues/749)) ([5b222a3](https://github.com/ai-driven-dev/framework/commit/5b222a36ccec5c5224ea366f145f49888bd9a8fb))
* **plugins:** a skill links only inside itself ([#772](https://github.com/ai-driven-dev/framework/issues/772)) ([1efb3d9](https://github.com/ai-driven-dev/framework/commit/1efb3d958897b88c9fde814d6e1e941f8978c519))
* **telemetry:** a record can predate its journal, and must say so ([#759](https://github.com/ai-driven-dev/framework/issues/759)) ([39a4e84](https://github.com/ai-driven-dev/framework/commit/39a4e84bd5828bf2be1cc6c64831a1682271ad54))
* **telemetry:** a second export is a second plugin ([#785](https://github.com/ai-driven-dev/framework/issues/785)) ([ba845f8](https://github.com/ai-driven-dev/framework/commit/ba845f86227599038be67fcf9c7736c4722a0502))
* **telemetry:** an agent row says who could be named ([#770](https://github.com/ai-driven-dev/framework/issues/770)) ([e4dc167](https://github.com/ai-driven-dev/framework/commit/e4dc16775f48c94f6a266471b0dab3bb466e1347))
* **telemetry:** an identity names the work it already did ([#761](https://github.com/ai-driven-dev/framework/issues/761)) ([38a5d43](https://github.com/ai-driven-dev/framework/commit/38a5d43501b2b14b3b65ae723cf137ca8931a590))


### Documentation

* **telemetry:** a prompt axis says what it cannot name ([#769](https://github.com/ai-driven-dev/framework/issues/769)) ([aee5721](https://github.com/ai-driven-dev/framework/commit/aee5721b32fb12d3a58b762ad8a9d37fe5cd6b02))

## Changelog
