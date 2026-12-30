# Changelog

## [3.4.0](https://github.com/ai-driven-dev/framework/compare/aidd-refine-v3.2.0...aidd-refine-v3.4.0) (2026-11-30)


### Features

* **aidd-refine:** challenge without a confidence score ([b8a4629](https://github.com/ai-driven-dev/framework/commit/b8a4629425ae1deb52d329d98449a54a8110ccb8))
* **aidd-refine:** challenge without a confidence score, its report checked through a contract ([5d2400d](https://github.com/ai-driven-dev/framework/commit/5d2400ddf4ff8749206c704fe763b44ecce5556d))
* **aidd-refine:** check the challenge report through a contract ([f3b56d3](https://github.com/ai-driven-dev/framework/commit/f3b56d32f9f7002d632f85603d2e7733883b2286))
* **aidd-refine:** check the persisted brainstorm brief and link each action to the next ([503859d](https://github.com/ai-driven-dev/framework/commit/503859d65727d2937ed0546dcf90ca4b66a4cfc3))
* **aidd-refine:** check the persisted brainstorm brief and link each action to the next ([#1084](https://github.com/ai-driven-dev/framework/issues/1084)) ([60b0f41](https://github.com/ai-driven-dev/framework/commit/60b0f4142e2c3e753ef8f1efc6f36e65bfca5566))
* **aidd-refine:** give the challenge attacks aimed at failure paths, state and claims ([c5dcfb0](https://github.com/ai-driven-dev/framework/commit/c5dcfb09fae8af2d1e40764fe059b41361f676c3))
* **aidd-refine:** keep each challenge round in the task folder ([13e75b0](https://github.com/ai-driven-dev/framework/commit/13e75b0bfcf9da5e87f186c675a6908ec38e441d))
* **aidd-refine:** lay the challenge report out like review and check it with the template op ([f378a73](https://github.com/ai-driven-dev/framework/commit/f378a738103b3f3e9dc7a220ed39560aab08021f))
* **cli:** let a plugin hook refuse a file write on every host ([#1370](https://github.com/ai-driven-dev/framework/issues/1370)) ([5e6fd25](https://github.com/ai-driven-dev/framework/commit/5e6fd2589e3cb2ef8f4768b215cf60a1d7987839))
* **framework:** check framework content through contracts ([8922b9b](https://github.com/ai-driven-dev/framework/commit/8922b9be53cd946e09edf45d34a46a92d128cc29))


### Bug Fixes

* **aidd-context:** judge agents on every markdown host, keep challenge reports where the hook looks ([#1360](https://github.com/ai-driven-dev/framework/issues/1360)) ([90bfa3b](https://github.com/ai-driven-dev/framework/commit/90bfa3b63a448e7da2442d70f3d711b21d937992))
* **aidd-refine:** answer with the challenge report alone and keep test results out of holds ([4ae0317](https://github.com/ai-driven-dev/framework/commit/4ae0317eaaf22422d355c6336fc400528fc84200))
* **aidd-refine:** answer with the challenge report as kept, without the read-back details ([2ed73f7](https://github.com/ai-driven-dev/framework/commit/2ed73f7c0cdf76eb361daba40c81473ebfeae5af))
* **aidd-refine:** drop findings that need an input no real use reaches before classifying the rest ([390e5ca](https://github.com/ai-driven-dev/framework/commit/390e5ca9eb3b6f97318e1b30e20b418e45fc8dbf))
* **aidd-refine:** drop from the challenge action what its links and its check already say ([8166ded](https://github.com/ai-driven-dev/framework/commit/8166dedc5228f1ddacfcb87dabc4b5be2c1e89dc))
* **aidd-refine:** drop the brief's approval status and the stop rule the diagram already draws ([#1084](https://github.com/ai-driven-dev/framework/issues/1084)) ([8b16d58](https://github.com/ai-driven-dev/framework/commit/8b16d582fc29bf9222e97406efc031ce1f626f43))
* **aidd-refine:** keep the stop rule in the router, where a model applies it on every turn ([#1084](https://github.com/ai-driven-dev/framework/issues/1084)) ([4a09c5b](https://github.com/ai-driven-dev/framework/commit/4a09c5b1a2d688f7ee2e2319a9ec0984a92bfc50))
* **aidd-refine:** let a stop end the questions where they are asked ([#1084](https://github.com/ai-driven-dev/framework/issues/1084)) ([65b8ec9](https://github.com/ai-driven-dev/framework/commit/65b8ec9ce910540d0365e7acf0f6918180fb990a))
* **aidd-refine:** link the brief check and keep its step to the authoring form ([#1084](https://github.com/ai-driven-dev/framework/issues/1084)) ([b6f4273](https://github.com/ai-driven-dev/framework/commit/b6f4273fe53734eae24ce09af2a69cb9aa4e35db))
* **aidd-refine:** link the challenge check and keep its step to the authoring form ([efa8a9e](https://github.com/ai-driven-dev/framework/commit/efa8a9e289d866062effe95ba2564939e2c4c76b))
* **aidd-refine:** run the challenge report's check before answering ([453b380](https://github.com/ai-driven-dev/framework/commit/453b3801e40e004c95b114e47eaf579368d71779))
* **aidd-refine:** run the challenge report's check before answering ([34e7df5](https://github.com/ai-driven-dev/framework/commit/34e7df5f3949ebe4fc9e689fefc206a770dd34aa))
* **aidd-refine:** state challenge's input in one line and select techniques where they are applied ([31a764e](https://github.com/ai-driven-dev/framework/commit/31a764efb8f7ca0d6cdc1215bb874ad4ca4fca43))
* **aidd-refine:** stop the brief check after three passes, as the other report checks do ([#1084](https://github.com/ai-driven-dev/framework/issues/1084)) ([99f8940](https://github.com/ai-driven-dev/framework/commit/99f8940f534d6402e3d3d7deca4403417bf5af09))
* **framework:** mark the remaining template slots as {{...}} ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([bb11a8d](https://github.com/ai-driven-dev/framework/commit/bb11a8dfb09fc1ffec0165a461da38bf7bbc5815))
* **refine:** clarify conversation review recommendations ([#1161](https://github.com/ai-driven-dev/framework/issues/1161)) ([de9fd10](https://github.com/ai-driven-dev/framework/commit/de9fd101f1594e6e11114fb5638458c7bffbab6a))


### Miscellaneous

* **aidd-refine:** move the challenge hook onto the plugin's shared engine ([4547b80](https://github.com/ai-driven-dev/framework/commit/4547b80adba758059d535b97b368b18739edf1c2))
* **aidd-refine:** sync the challenge contract's engine copies ([54b77ef](https://github.com/ai-driven-dev/framework/commit/54b77ef615276d946f673a22f1a00b168a77c358))
* **aidd-refine:** sync the challenge contract's engine copies ([472b6d1](https://github.com/ai-driven-dev/framework/commit/472b6d1302f441337a7472ae1fb2f8a6792fcbb6))
* **aidd-ui:** merge next into the compare page branch ([f20b663](https://github.com/ai-driven-dev/framework/commit/f20b663ab54c538cd963e34f45992ade5d0b835f))
* **aidd-ui:** merge the compare page branch, next included, into the screens branch ([bd32580](https://github.com/ai-driven-dev/framework/commit/bd3258044c50cf203c2c1dbedeb41f68a423058c))
* release main ([b7f3e40](https://github.com/ai-driven-dev/framework/commit/b7f3e40776ae6964e19c47a7651518af86fc5f2f))
* **release:** reset the release anchors so the next release is a complete v5.15.0 ([ce5406f](https://github.com/ai-driven-dev/framework/commit/ce5406f4a6eea07afe4a80628f41aaa27afb9c34))


### Documentation

* **framework:** mark every template slot as {{…}} ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([04119a5](https://github.com/ai-driven-dev/framework/commit/04119a5f9b8d2b91fbff6b8f1f721c1993e0b0c0))
* say per host whether a hook's person message reaches the person ([#1399](https://github.com/ai-driven-dev/framework/issues/1399)) ([5a4f63e](https://github.com/ai-driven-dev/framework/commit/5a4f63ee35e2da644f9999420e9409c833eb9c38))


### Refactoring

* **aidd-refine:** attack duplication and give the challenge decision its own reference ([5673d88](https://github.com/ai-driven-dev/framework/commit/5673d8845add324bbb859ef89cf35f7b5668330e))
* **aidd-refine:** fit the challenge skill to the skill authoring rules ([e757f94](https://github.com/ai-driven-dev/framework/commit/e757f9450d4c14288cb96da35f493255238a4477))
* **aidd-refine:** give shadow-areas a router, a report contract and one home per fact ([e4c1d4f](https://github.com/ai-driven-dev/framework/commit/e4c1d4f5cfa2817e97bc9e632f76c54fbca78ffe))
* **aidd-refine:** give shadow-areas a router, a report contract and one home per fact ([4d34d93](https://github.com/ai-driven-dev/framework/commit/4d34d93a2ab2164c5dc79b40b5b8bdb3383c7590))
* **aidd-refine:** lean the challenge skill to the skill authoring format ([ad12762](https://github.com/ai-driven-dev/framework/commit/ad12762be801d56cacb1d9e3e544af79b8612560))
* **aidd-refine:** rebuild shadow-areas on a strict report contract ([#1396](https://github.com/ai-driven-dev/framework/issues/1396)) ([7839784](https://github.com/ai-driven-dev/framework/commit/7839784e21bfa74c9faf107925b314220f23956d))
* **aidd-refine:** write the brainstorm skill in the skill generator's format ([#1084](https://github.com/ai-driven-dev/framework/issues/1084)) ([b2cad96](https://github.com/ai-driven-dev/framework/commit/b2cad96fdba1e8a82b53983a4b9fa639f93c42b4))
* **cli:** one owner for each rule, helper and adapter part after the merge wave ([#1398](https://github.com/ai-driven-dev/framework/issues/1398)) ([31034ca](https://github.com/ai-driven-dev/framework/commit/31034cacaebfd7369f78d422f9a545399992ef58))
* **hooks:** one owner for the hooks state folder ([#1392](https://github.com/ai-driven-dev/framework/issues/1392)) ([dee7be2](https://github.com/ai-driven-dev/framework/commit/dee7be204055174a136d48d9511cec8d8fbd3a8e))
* **scripts:** lean, self-checking contract format, documented once ([#1357](https://github.com/ai-driven-dev/framework/issues/1357)) ([033b59e](https://github.com/ai-driven-dev/framework/commit/033b59e3e6846ac68db40b79bdc4fb73adbfdb50))

## [3.2.0](https://github.com/ai-driven-dev/framework/compare/aidd-refine-v3.1.2...aidd-refine-v3.2.0) (2026-11-13)


### Features

* **aidd-context:** lint memory files and hand a write's own errors back to the model ([2e808b6](https://github.com/ai-driven-dev/framework/commit/2e808b6444aa7872383630a55d794d3dc8a41b9a))
* **aidd-context:** one memory entry on the hook contract ([76d6351](https://github.com/ai-driven-dev/framework/commit/76d63510706d332c495a287e9cfc7b296367591d))
* **aidd-refine:** rename improve into review-conversation and read whole session trees ([#1068](https://github.com/ai-driven-dev/framework/issues/1068)) ([82c9d3d](https://github.com/ai-driven-dev/framework/commit/82c9d3da8c5e251be76c8c271663f2a5de6b35ef))
* **refine:** make conversation reviews evidence-led and actionable ([#1153](https://github.com/ai-driven-dev/framework/issues/1153)) ([4869bb0](https://github.com/ai-driven-dev/framework/commit/4869bb043f6f1b098a5c5f8612ad7ef1f0be0c0d))


### Documentation

* rewrite the documentation set by audience ([#1131](https://github.com/ai-driven-dev/framework/issues/1131)) ([b90bffa](https://github.com/ai-driven-dev/framework/commit/b90bffada166c69f4e3952dd5e56abfcad540264))


### Refactoring

* **aidd-context:** lean project memory, one hook contract and one hook path in the CLI ([05f0bce](https://github.com/ai-driven-dev/framework/commit/05f0bce8444891a9df6c717431ddeea7f0e23a3b))

## [3.1.2](https://github.com/ai-driven-dev/framework/compare/aidd-refine-v3.1.1...aidd-refine-v3.1.2) (2026-10-26)


### Refactoring

* **aidd-refine:** lean the brainstorm skill for small models ([#1072](https://github.com/ai-driven-dev/framework/issues/1072)) ([f9a1ba2](https://github.com/ai-driven-dev/framework/commit/f9a1ba2b9d01b1d3b7bf9ff93111a2b88d2d973a))

## [3.1.1](https://github.com/ai-driven-dev/framework/compare/aidd-refine-v3.1.0...aidd-refine-v3.1.1) (2026-10-16)


### Bug Fixes

* **cli:** preserve noninteractive git fetches with simple-git v4 ([4ffbc0a](https://github.com/ai-driven-dev/framework/commit/4ffbc0a2f96a679b403d5eaa3f9c74c36bc5138e))


### Refactoring

* **aidd-refine:** simplify improve instructions ([#945](https://github.com/ai-driven-dev/framework/issues/945)) ([0cb7911](https://github.com/ai-driven-dev/framework/commit/0cb791163411b62f710441f6f5fe83a0c4319182))

## [3.1.0](https://github.com/ai-driven-dev/framework/compare/aidd-refine-v3.0.1...aidd-refine-v3.1.0) (2026-09-24)


### Features

* **aidd-refine:** add conversation improvement workflow ([77c167c](https://github.com/ai-driven-dev/framework/commit/77c167ccef99a727acd818cd35a63953af85c668))
* **aidd-refine:** add interactive improve report ([1dd99b9](https://github.com/ai-driven-dev/framework/commit/1dd99b9dfe56f9d0ae2fc258c33091fd57d699f5))

## [3.0.1](https://github.com/ai-driven-dev/framework/compare/aidd-refine-v3.0.0...aidd-refine-v3.0.1) (2026-09-09)


### Miscellaneous

* back-merge main into next (conflicts) ([#641](https://github.com/ai-driven-dev/framework/issues/641)) ([7d2d390](https://github.com/ai-driven-dev/framework/commit/7d2d390057c2e93f5160f068d038adf306405a17))

## [3.0.0](https://github.com/ai-driven-dev/framework/compare/aidd-refine-v2.2.4...aidd-refine-v3.0.0) (2026-08-14)


### ⚠ BREAKING CHANGES

* **refine:** `aidd-refine:03-condense` is removed, and the skills after it are renumbered: `04-shadow-areas` becomes `03-shadow-areas`, and `05-fact-check` becomes `04-fact-check`. Any pinned reference to the old names must be updated. The plugin no longer ships a hooks directory.

### Features

* **refine:** remove condense skill and its hook ([#624](https://github.com/ai-driven-dev/framework/issues/624)) ([e7e2c43](https://github.com/ai-driven-dev/framework/commit/e7e2c43819ca6e8f976d5d613c0b4dfc23e51019))

## [2.2.4](https://github.com/ai-driven-dev/framework/compare/aidd-refine-v2.2.3...aidd-refine-v2.2.4) (2026-08-07)


### Refactoring

* **framework:** one home for the skill contract ([#601](https://github.com/ai-driven-dev/framework/issues/601)) ([415a777](https://github.com/ai-driven-dev/framework/commit/415a77706c84277036dc7470d6dc329f9abde1de))

## [2.2.3](https://github.com/ai-driven-dev/framework/compare/aidd-refine-v2.2.2...aidd-refine-v2.2.3) (2026-08-06)


### Refactoring

* **orchestrator:** replace SDLC actions with protocols ([#517](https://github.com/ai-driven-dev/framework/issues/517)) ([ed81604](https://github.com/ai-driven-dev/framework/commit/ed816044709b2b7081cc00ad2103a8571bf0ad6c))
* **plugins:** action citations use markdown links, not @ ([c5da712](https://github.com/ai-driven-dev/framework/commit/c5da7126ef30354e17d4665300bd88481fc7c816))

## [2.2.2](https://github.com/ai-driven-dev/framework/compare/aidd-refine-v2.2.1...aidd-refine-v2.2.2) (2026-07-31)


### Refactoring

* **aidd-refine:** 01-brainstorm moves from fixed probing loop to internal discovery map ([#510](https://github.com/ai-driven-dev/framework/issues/510)) ([824220e](https://github.com/ai-driven-dev/framework/commit/824220e7361a9793f7751d54bf0f4d3c22535523)), closes [#504](https://github.com/ai-driven-dev/framework/issues/504)

## [2.2.1](https://github.com/ai-driven-dev/framework/compare/aidd-refine-v2.2.0...aidd-refine-v2.2.1) (2026-07-10)


### Refactoring

* remove per-skill README.md mirrors ([#302](https://github.com/ai-driven-dev/framework/issues/302)) ([#396](https://github.com/ai-driven-dev/framework/issues/396)) ([1b94c3c](https://github.com/ai-driven-dev/framework/commit/1b94c3c0108c21eacfacf63f55fa7a24dc79d8dd))

## [2.2.0](https://github.com/ai-driven-dev/framework/compare/aidd-refine-v2.1.0...aidd-refine-v2.2.0) (2026-07-06)


### Features

* **framework:** read action files before running, across all skills ([#389](https://github.com/ai-driven-dev/framework/issues/389)) ([9d592a6](https://github.com/ai-driven-dev/framework/commit/9d592a6d8c1ca3d0ac8f8aaf54e30e7186a8eb48))

## [2.1.0](https://github.com/ai-driven-dev/framework/compare/aidd-refine-v2.0.0...aidd-refine-v2.1.0) (2026-06-30)


### Features

* **skills:** sync argument hints ([#296](https://github.com/ai-driven-dev/framework/issues/296)) ([5aa9216](https://github.com/ai-driven-dev/framework/commit/5aa92166cc80d74c79a1dab183224517c3fb1f49))


### Refactoring

* **aidd-dev:** redesign 01-plan into gather/explore/wireframe/plan ([#271](https://github.com/ai-driven-dev/framework/issues/271)) ([dba017e](https://github.com/ai-driven-dev/framework/commit/dba017e8e4c6ef9bc80325791495f1b5fe8c350b)), closes [#292](https://github.com/ai-driven-dev/framework/issues/292) [#265](https://github.com/ai-driven-dev/framework/issues/265) [#276](https://github.com/ai-driven-dev/framework/issues/276)
* **aidd-refine:** align skills with skill contract ([#327](https://github.com/ai-driven-dev/framework/issues/327)) ([bc69310](https://github.com/ai-driven-dev/framework/commit/bc693100ce14d4ce6de0ebecaa7883e67bccef5d))
* conform remaining skills to the authoring contract ([#334](https://github.com/ai-driven-dev/framework/issues/334)) ([dcc232a](https://github.com/ai-driven-dev/framework/commit/dcc232a5a7a7bcdf0c477b36399fd4d412685022))

## [2.0.0](https://github.com/ai-driven-dev/framework/compare/aidd-refine-v1.1.2...aidd-refine-v2.0.0) (2026-06-19)


### ⚠ BREAKING CHANGES

* **framework:** auto-routing is removed. Skills are now manual-invoke only; the prompt-to-skill routing hint no longer runs.

### Features

* **framework:** remove evals system end-to-end ([#261](https://github.com/ai-driven-dev/framework/issues/261)) ([9a3c1b8](https://github.com/ai-driven-dev/framework/commit/9a3c1b8237359842f3200683732bc73b825582f6))


### Miscellaneous

* **framework:** rename repository URLs aidd-framework to framework ([#266](https://github.com/ai-driven-dev/framework/issues/266)) ([7cfc0a3](https://github.com/ai-driven-dev/framework/commit/7cfc0a3cf5fcd8eb068000744f2854d19624546f))


### Refactoring

* **aidd-refine:** rebuild brainstorm as a deep conversational prober ([#298](https://github.com/ai-driven-dev/framework/issues/298)) ([51a86b5](https://github.com/ai-driven-dev/framework/commit/51a86b52c6dd05e4b81b3cf33cd14d5a5ad6ed6e))

## [1.1.2](https://github.com/ai-driven-dev/aidd-framework/compare/aidd-refine-v1.1.1...aidd-refine-v1.1.2) (2026-06-03)


### Bug Fixes

* **framework:** make all 31 skill names spec-compliant (kebab, folder-matched, no colons) ([#172](https://github.com/ai-driven-dev/aidd-framework/issues/172)) ([a47505f](https://github.com/ai-driven-dev/aidd-framework/commit/a47505f5d63e939db0bf28629adbafec888e28e6))

## [1.1.1](https://github.com/ai-driven-dev/aidd-framework/compare/aidd-refine-v1.1.0...aidd-refine-v1.1.1) (2026-05-29)


### Refactoring

* **aidd-context:** unify 03-context-generate on Model Y tool-resolution ([#155](https://github.com/ai-driven-dev/aidd-framework/issues/155)) ([09e3c56](https://github.com/ai-driven-dev/aidd-framework/commit/09e3c564a3c1c12e9915f85dff7902a613919a98))

## [1.1.0](https://github.com/ai-driven-dev/aidd-framework/compare/aidd-refine-v1.0.0...aidd-refine-v1.1.0) (2026-05-21)


### Features

* **aidd-refine:** add fact-check skill ([#140](https://github.com/ai-driven-dev/aidd-framework/issues/140)) ([8b1eb77](https://github.com/ai-driven-dev/aidd-framework/commit/8b1eb77da505bae8a3a042fac7288a7d78eec760))


### Documentation

* fix coherence defects in README, docs, and plugin READMEs ([7bb04ac](https://github.com/ai-driven-dev/aidd-framework/commit/7bb04ac7f2fe922cdc2dc2402b592d5346e18166))
* fix coherence defects in README, docs, and plugin READMEs ([afcbca3](https://github.com/ai-driven-dev/aidd-framework/commit/afcbca3babc6c64714b826a83937d74ebbf2317c))

## [1.0.0](https://github.com/ai-driven-dev/aidd-framework/compare/aidd-refine-v1.0.0...aidd-refine-v1.0.0) (2026-05-19)


### Features

* **aidd-refine:** add shadow-areas gap analyzer skill + evals CI ([0a731ad](https://github.com/ai-driven-dev/aidd-framework/commit/0a731adce448786520701a64d69ed0af24994087))
* **framework:** refactor to marketplace plugin architecture and skills ([27128a9](https://github.com/ai-driven-dev/aidd-framework/commit/27128a96314904b7b57b0bc419e4d29b7a7edaf0))


### Bug Fixes

* **framework:** correct slash command naming in docs ([adad60a](https://github.com/ai-driven-dev/aidd-framework/commit/adad60aacaa120f3abf55100625bed7a3a87a50a))


### Miscellaneous

* **aidd-refine:** clean up shadow-areas evals and catalog ([f577db6](https://github.com/ai-driven-dev/aidd-framework/commit/f577db65837b9e59617526f4dd055d3f7147bef7))
* **ci:** SHA-pin every external action and add CodeQL workflow ([66d5fcf](https://github.com/ai-driven-dev/aidd-framework/commit/66d5fcf99776df2885a84b2ef70943ff63099748))
* **framework:** bump aidd-pm to 1.0.0 and apply audit fixes ([97573bc](https://github.com/ai-driven-dev/aidd-framework/commit/97573bcf1b7624f6cf1acaa62791b9cdbe1b237b))
* **framework:** merge feat/readme-wow into main ([8f42cfc](https://github.com/ai-driven-dev/aidd-framework/commit/8f42cfc067dd973d0d689593a59da0582f2168e6))
* **framework:** regenerate plugin catalogs after audit sweep ([448b111](https://github.com/ai-driven-dev/aidd-framework/commit/448b111662335197c9e4e415db391fc4e8d5c79f))
* **framework:** release as 4.0.0 ([5b0fc9d](https://github.com/ai-driven-dev/aidd-framework/commit/5b0fc9d9116e37abe7ef5dbb5d06438f607475e8))
* **framework:** self-host summarize-markdown.mjs for per-plugin CATALOG ([ee62862](https://github.com/ai-driven-dev/aidd-framework/commit/ee6286237d3b1b97ebaf67aa68f8152015d61e90))
* **framework:** trigger ci recheck after history rewrite ([391760e](https://github.com/ai-driven-dev/aidd-framework/commit/391760e19eb69fe80e098c3aefc3c527cda2169a))


### Documentation

* **framework:** add per-plugin CATALOG.md (auto-generated) ([d613282](https://github.com/ai-driven-dev/aidd-framework/commit/d61328242639bb77909055019629b1da3891bffc))
* phase 1 critical audit fixes (skill invocations, catalog, templates) ([5b5342b](https://github.com/ai-driven-dev/aidd-framework/commit/5b5342b890ae0be4eb8302fd36e5a4d8882b9cbb))
* phase 2 high-severity audit fixes (security, lefthook, accuracy) ([95f29c3](https://github.com/ai-driven-dev/aidd-framework/commit/95f29c33c6a523166eaf09e0293000ee356a27dd))
* phase 3 medium/low audit fixes (OSS scaffolding, UX, accuracy) ([5e43650](https://github.com/ai-driven-dev/aidd-framework/commit/5e436502d7632b377f73129cfb73d312c3eea9ce))
* propagate per-skill README pattern across all plugins ([4427e3e](https://github.com/ai-driven-dev/aidd-framework/commit/4427e3ee7c096d03f7d7b30d418f3484e9d0541a))


### Refactoring

* **framework:** canonical action shape, model-A rules, plugin audit sweep ([29ef579](https://github.com/ai-driven-dev/aidd-framework/commit/29ef579a683302c28f23de383acc1912ebcfe01e))
* **framework:** extract meta-cognition skills into dedicated plugin ([2bf0b6e](https://github.com/ai-driven-dev/aidd-framework/commit/2bf0b6e5e8cb2d300808332cbe68af626d72009f))
