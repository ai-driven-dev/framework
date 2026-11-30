# Changelog

## [2.13.0](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.11.0...aidd-context-v2.13.0) (2026-11-30)


### Features

* **aidd-context:** carry artifact findings on the single Stop answer ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([ada1172](https://github.com/ai-driven-dev/framework/commit/ada1172bb00634b3e41101499cfde79780c9bf45))
* **aidd-context:** judge agents and commands of every host the contract fits ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([5b41e16](https://github.com/ai-driven-dev/framework/commit/5b41e168ee9c789704f307689706178ac16a16ac))
* **aidd-context:** judge Kiro agents and skills at turn end ([#1369](https://github.com/ai-driven-dev/framework/issues/1369)) ([317bf6c](https://github.com/ai-driven-dev/framework/commit/317bf6c030a85287fe163e74268ddc42f7e3cf0b)), closes [#1364](https://github.com/ai-driven-dev/framework/issues/1364)
* **aidd-context:** write for kiro and kimi and detect kilo, kiro and kimi in the generators ([#1371](https://github.com/ai-driven-dev/framework/issues/1371)) ([ac73e9e](https://github.com/ai-driven-dev/framework/commit/ac73e9e87341dfc50ef1205a61c3fdac8b79bb9f))
* **cli:** deliver aidd plugins to antigravity as project plugins ([#1386](https://github.com/ai-driven-dev/framework/issues/1386)) ([5c10ad1](https://github.com/ai-driven-dev/framework/commit/5c10ad14799b7150671ff84e8586f92de389e3ea))
* **cli:** let a plugin hook refuse a file write on every host ([#1370](https://github.com/ai-driven-dev/framework/issues/1370)) ([5e6fd25](https://github.com/ai-driven-dev/framework/commit/5e6fd2589e3cb2ef8f4768b215cf60a1d7987839))
* **framework:** check every heading level of a template, not only level 2 ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([729c4a4](https://github.com/ai-driven-dev/framework/commit/729c4a45ade6cb457f22e0061cae0e6e18464112))
* **framework:** check framework content through contracts ([8922b9b](https://github.com/ai-driven-dev/framework/commit/8922b9be53cd946e09edf45d34a46a92d128cc29))
* **framework:** check written artifacts at turn end in plugins ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([2a3a53c](https://github.com/ai-driven-dev/framework/commit/2a3a53ce801c3f96d8da8e9de75247d8e4f1c4d1))
* **framework:** check written artifacts at turn end with a generated hook ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([aaf834c](https://github.com/ai-driven-dev/framework/commit/aaf834cfa352c5f1defb17884db54bcc12efcf29))
* **framework:** contracts declare the user-project scope of their artifacts ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([0164472](https://github.com/ai-driven-dev/framework/commit/0164472e77f7206799e597d2c0c39ad8014744e6))
* **framework:** file contracts report the real file and line of each hit ([34bb45f](https://github.com/ai-driven-dev/framework/commit/34bb45f5ca0095995150fd6d223657b4cde2a291))
* **framework:** skill rules replace name, link and sibling tests ([ab0bde0](https://github.com/ai-driven-dev/framework/commit/ab0bde0bbe90b1cd269935da0231d8e814bd3ab1))
* **framework:** validate manifests, marketplace and settings against the official schemas ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([629cd4d](https://github.com/ai-driven-dev/framework/commit/629cd4d0d67b587acad13ca46c13bf3fd5557f56))
* **framework:** validate rules, commands, stories and hook configs against contracts ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([b3e842c](https://github.com/ai-driven-dev/framework/commit/b3e842c0d0267e1d0dd3e941cfea202ce3bcc3c0))
* **framework:** validate skills and agents against a contract ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([8d29227](https://github.com/ai-driven-dev/framework/commit/8d29227d9eb81b979f70acbbd984cfa04953cd1a))
* **lefthook:** run the contract check in hooks and CI ([b7fd022](https://github.com/ai-driven-dev/framework/commit/b7fd02279485f1509876213831b69d5f8fd39499))
* **scripts:** judge skills, agents and commands a shell command names ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([bf542c0](https://github.com/ai-driven-dev/framework/commit/bf542c06ecd23baa4222b9ab4bf034793d836f64))


### Bug Fixes

* **aidd-context:** avoid temporary skill plans and redundant rules ([7fbef3a](https://github.com/ai-driven-dev/framework/commit/7fbef3a6f63aa6367f9331ffdcedef14d6be4e58))
* **aidd-context:** avoid temporary skill plans and redundant rules ([a4837d8](https://github.com/ai-driven-dev/framework/commit/a4837d8d0f093cde9817425ae07419f57fd10c2a))
* **aidd-context:** fix the generator defects small-model trials exposed ([#1273](https://github.com/ai-driven-dev/framework/issues/1273)) ([b2a1877](https://github.com/ai-driven-dev/framework/commit/b2a187738cd45dae07aa313e34f4090c729ef281))
* **aidd-context:** judge agents on every markdown host, keep challenge reports where the hook looks ([#1360](https://github.com/ai-driven-dev/framework/issues/1360)) ([90bfa3b](https://github.com/ai-driven-dev/framework/commit/90bfa3b63a448e7da2442d70f3d711b21d937992))
* **aidd-context:** keep memory's turn-end answer when the artifact check throws ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([1a07f63](https://github.com/ai-driven-dev/framework/commit/1a07f63c06a46a1944a8c5e44d82106813e1a844))
* **aidd-context:** keep skill rules on one line and drop redundant stop edges ([#1231](https://github.com/ai-driven-dev/framework/issues/1231)) ([8d67ae9](https://github.com/ai-driven-dev/framework/commit/8d67ae942fd61e36daca9b1f28a25ad065ca26c9))
* **aidd-context:** make the lean skill contract hold on small models in skill-generate ([#1249](https://github.com/ai-driven-dev/framework/issues/1249)) ([356784f](https://github.com/ai-driven-dev/framework/commit/356784f76abcd8dbeb1f7d6f6113ac24554f7e65))
* **aidd-context:** make the skill generator's scripts robust to CRLF, unsafe slugs and crashes ([#1228](https://github.com/ai-driven-dev/framework/issues/1228)) ([d99d97a](https://github.com/ai-driven-dev/framework/commit/d99d97a13896b4e85004467035349bafa84d5161))
* **aidd-context:** retry a held rename and sweep stale memory temp files ([#1018](https://github.com/ai-driven-dev/framework/issues/1018)) ([93227ef](https://github.com/ai-driven-dev/framework/commit/93227ef1110fc23835a5ecd6c3781ec4275d20de))
* **aidd-context:** tighten the hook generator's text and name each host's shell command argument ([#1393](https://github.com/ai-driven-dev/framework/issues/1393)) ([7b6489d](https://github.com/ai-driven-dev/framework/commit/7b6489dee4d02b47e8edf82212cab19c4019ff7a))
* **aidd-context:** write project memory through a temp file and rename ([bbb4f28](https://github.com/ai-driven-dev/framework/commit/bbb4f28d6eb3d69390a1926a4de244fd013078a8))
* **aidd-context:** write project memory through a temp file and rename ([#1018](https://github.com/ai-driven-dev/framework/issues/1018)) ([1315216](https://github.com/ai-driven-dev/framework/commit/131521645f76ea3571c09e6646016380f842ae0d))
* **framework:** align five templates with what their writers produce ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([286b619](https://github.com/ai-driven-dev/framework/commit/286b6192ae7a64105715c3d13aed6a99c444d8f0))
* **framework:** keep each plugin's artifact hook state apart and survive bad entries ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([5c25dfe](https://github.com/ai-driven-dev/framework/commit/5c25dfe52b506d579d175e82005be017668a4809))
* **framework:** keep the recipe template on the slot form the CLI validator reads ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([7871e11](https://github.com/ai-driven-dev/framework/commit/7871e11996dcdbc807f4a23e79e7ba752ae75c2f))
* **framework:** let a contract with no rules run ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([34482f6](https://github.com/ai-driven-dev/framework/commit/34482f60cb86ecffd4d439d3c9bf3774e6ce1b0a))
* **framework:** make artifact hook findings fixable on every host ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([de8c519](https://github.com/ai-driven-dev/framework/commit/de8c519c53089ea3fd268782dfe388b29ec81260))
* **framework:** mark the remaining template slots as {{...}} ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([bb11a8d](https://github.com/ai-driven-dev/framework/commit/bb11a8dfb09fc1ffec0165a461da38bf7bbc5815))
* **framework:** run repo-wide contracts when a scoped file is one they read ([382362f](https://github.com/ai-driven-dev/framework/commit/382362f84246768ccbcb4d92aac66daa781bb797))
* **framework:** show a slotted heading as a fill-in in its finding ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([0a0ecd9](https://github.com/ai-driven-dev/framework/commit/0a0ecd9066565fccbf72641ad743261c834911ff))
* **framework:** skip install-written artifacts in the shell scan and cap the Stop answer ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([81daa38](https://github.com/ai-driven-dev/framework/commit/81daa38d3b120ce5fdef3affcc2be6d28629d08b))
* **framework:** walk each artifact scope once at turn end ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([96d8b96](https://github.com/ai-driven-dev/framework/commit/96d8b96005daacc29b34da17a4acaa0b803053ca))
* **framework:** word a slotted missing heading as a shape, reset stack on 2nd title ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([30dbace](https://github.com/ai-driven-dev/framework/commit/30dbace4016bc4b935dc0b1a5271bd0229727662))
* **scripts:** make the unknown heading fix one instruction ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([2e2e849](https://github.com/ai-driven-dev/framework/commit/2e2e8498f353b42ff0358d5b2178f41b7335d300))
* **scripts:** say where an unknown template heading belongs ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([2a5e16a](https://github.com/ai-driven-dev/framework/commit/2a5e16a4ee33055d98b46f2bc6f78e02b7158b3c))


### Miscellaneous

* **aidd-ui:** merge next into the compare page branch ([f20b663](https://github.com/ai-driven-dev/framework/commit/f20b663ab54c538cd963e34f45992ade5d0b835f))
* **aidd-ui:** merge the compare page branch, next included, into the screens branch ([bd32580](https://github.com/ai-driven-dev/framework/commit/bd3258044c50cf203c2c1dbedeb41f68a423058c))
* **framework:** merge feat/1149-artifact-hook ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([78e439e](https://github.com/ai-driven-dev/framework/commit/78e439e8e5cfdef47184869cd67dbc940fdc4e05))
* **framework:** merge feat/1149-artifact-hook ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([0bf6668](https://github.com/ai-driven-dev/framework/commit/0bf6668b35193985f0bef0b878e489d968f8edeb))
* **framework:** merge feat/1149-artifact-hook fix and finish the review notes ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([0306a19](https://github.com/ai-driven-dev/framework/commit/0306a19a4db20d9bd16a53b162744b7410fae4da))
* **framework:** merge feat/1149-artifact-hook into 1149-dev-contracts ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([e4b357a](https://github.com/ai-driven-dev/framework/commit/e4b357a97982e5d0db7d881bb5fcd432073eae3d))
* **framework:** merge feat/1149-artifact-hook into feat/1149-dev-contracts ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([91f67b6](https://github.com/ai-driven-dev/framework/commit/91f67b6eec40c2e0b216baea4b5405ae3c958240))
* **framework:** merge feat/1149-artifact-hook into feat/1149-dev-contracts ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([c893f72](https://github.com/ai-driven-dev/framework/commit/c893f7279e719fb6e2e354bc38acc69891c13f90))
* **framework:** merge feat/1149-artifact-hook into feat/1149-dev-contracts ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([92a2713](https://github.com/ai-driven-dev/framework/commit/92a2713f4308ea9a399c9669c1e3a539d0d74002))
* **framework:** merge feat/1149-contract-validation fix ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([24b504a](https://github.com/ai-driven-dev/framework/commit/24b504a00a06a8317f44c3af3e96ddbfcd4fb20f))
* **framework:** merge feat/1149-contract-validation into 1165-run-in-hooks ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([95c2fdf](https://github.com/ai-driven-dev/framework/commit/95c2fdfd6d7b3754bf796b957d40d986a6d147d5))
* **framework:** merge feat/1149-contract-validation into feat/1165-run-in-hooks ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([77ff1f4](https://github.com/ai-driven-dev/framework/commit/77ff1f4083719f9847904bdecbfeba2d28bd8fe8))
* **framework:** merge feat/1149-contract-validation into feat/1165-run-in-hooks ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([d38cb90](https://github.com/ai-driven-dev/framework/commit/d38cb90ba2d5f4fac910488e1947403a6c9a3733))
* **framework:** merge feat/1149-contract-validation into feat/1165-run-in-hooks ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([362cbd9](https://github.com/ai-driven-dev/framework/commit/362cbd93b00baf8360fb53ee8f951a7e32403104))
* **framework:** merge feat/1165-run-in-hooks ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([653669b](https://github.com/ai-driven-dev/framework/commit/653669b9e00a5f000b86e6fb803561c6ba920f6b))
* **framework:** merge feat/1165-run-in-hooks fix ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([90b76ad](https://github.com/ai-driven-dev/framework/commit/90b76ad47edf6a0e8017aa6b85c5b5d92564e152))
* **framework:** merge feat/1165-run-in-hooks into 1149-artifact-hook ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([6afd0fb](https://github.com/ai-driven-dev/framework/commit/6afd0fb1373411ac49502a5b98b411344ab9a11b))
* **framework:** merge feat/1165-run-in-hooks into feat/1149-artifact-hook ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([6f8e939](https://github.com/ai-driven-dev/framework/commit/6f8e939db6e2ddbec52e1dad0ad110af3562dcad))
* **framework:** merge feat/1165-run-in-hooks into feat/1149-artifact-hook ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([a6578b3](https://github.com/ai-driven-dev/framework/commit/a6578b3b2de16c980549a174e2d5abe5c2a31640))
* **framework:** merge feat/1165-run-in-hooks into feat/1149-artifact-hook ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([e4a6220](https://github.com/ai-driven-dev/framework/commit/e4a6220d75533404e7fcfc22e1ee7faab4332e9b))
* **framework:** sync contract ops copies ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([eb5b35f](https://github.com/ai-driven-dev/framework/commit/eb5b35fc84af24fc38e225b09378711f896bbfdf))
* release main ([b7f3e40](https://github.com/ai-driven-dev/framework/commit/b7f3e40776ae6964e19c47a7651518af86fc5f2f))
* **release:** reset the release anchors so the next release is a complete v5.15.0 ([ce5406f](https://github.com/ai-driven-dev/framework/commit/ce5406f4a6eea07afe4a80628f41aaa27afb9c34))
* **scripts:** re-sync engine copies ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([54e0725](https://github.com/ai-driven-dev/framework/commit/54e0725a0d10f000958e071198cd631ef58548c8))
* **scripts:** re-sync engine copies ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([909bc3b](https://github.com/ai-driven-dev/framework/commit/909bc3b6ddb634dbe617b1eff0af4f2752ffa9f7))


### Documentation

* **aidd-context:** name kimi's plugin manifest hooks in the explore and hook generator references ([#1410](https://github.com/ai-driven-dev/framework/issues/1410)) ([399b52f](https://github.com/ai-driven-dev/framework/commit/399b52f5d22c9346b5143ce8dda23367c0311e6f))
* **aidd-context:** shorten scaffold instruction ([b57918d](https://github.com/ai-driven-dev/framework/commit/b57918d16c97379a2562b2307ed771f243475c3a))
* **aidd-context:** word the validate step the same in every skill ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([f94654a](https://github.com/ai-driven-dev/framework/commit/f94654a095555005c3a3e7774682263b8f5ac757))
* **framework:** bound the validate loops and note baseline renames ([e40f4eb](https://github.com/ai-driven-dev/framework/commit/e40f4eba998d0999ff452972499bd8131c3adc0e))
* **framework:** mark every template slot as {{…}} ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([04119a5](https://github.com/ai-driven-dev/framework/commit/04119a5f9b8d2b91fbff6b8f1f721c1993e0b0c0))
* **framework:** state what each host carries for hooks ([#1372](https://github.com/ai-driven-dev/framework/issues/1372)) ([7ae96d0](https://github.com/ai-driven-dev/framework/commit/7ae96d0ede01bc82c8bf8ff4a3ecb2bdd520aa6c))
* say per host whether a hook's person message reaches the person ([#1399](https://github.com/ai-driven-dev/framework/issues/1399)) ([5a4f63e](https://github.com/ai-driven-dev/framework/commit/5a4f63ee35e2da644f9999420e9409c833eb9c38))


### Refactoring

* **aidd-context:** apply the lean skill contract to agent-generate ([#1233](https://github.com/ai-driven-dev/framework/issues/1233)) ([d43935a](https://github.com/ai-driven-dev/framework/commit/d43935a2658d15aae9fe165428b1d4184f62552d))
* **aidd-context:** apply the lean skill contract to command-generate ([#1243](https://github.com/ai-driven-dev/framework/issues/1243)) ([2d0ed46](https://github.com/ai-driven-dev/framework/commit/2d0ed4613ed4fe742f9608f703490e5ca4e62018))
* **aidd-context:** apply the lean skill contract to hook-generate ([#1248](https://github.com/ai-driven-dev/framework/issues/1248)) ([a693b26](https://github.com/ai-driven-dev/framework/commit/a693b26cb3cf28d904dab27b87fc9e96406424f6))
* **aidd-context:** apply the lean skill contract to rule-generate ([#1226](https://github.com/ai-driven-dev/framework/issues/1226)) ([0604eaf](https://github.com/ai-driven-dev/framework/commit/0604eaf1a94be04b966c989052ef0edbf09aa719))
* **aidd-context:** generate each host's native project hook from one cited mapping ([#1383](https://github.com/ai-driven-dev/framework/issues/1383)) ([77d4930](https://github.com/ai-driven-dev/framework/commit/77d49305a62a23d9633bf400781310fdeda1a931))
* **aidd-context:** rewrite learn in the generator skill format ([#1271](https://github.com/ai-driven-dev/framework/issues/1271)) ([d5c6141](https://github.com/ai-driven-dev/framework/commit/d5c61413020629f1e26829ff7f85a28286591dd4))
* **aidd-context:** route context-generate through a diagram ([#1256](https://github.com/ai-driven-dev/framework/issues/1256)) ([62df139](https://github.com/ai-driven-dev/framework/commit/62df13905d60c839ffd20b597b90d153cf48ae13))
* **aidd-context:** streamline skill generation and validation ([#1092](https://github.com/ai-driven-dev/framework/issues/1092)) ([99958de](https://github.com/ai-driven-dev/framework/commit/99958de8e1e26dfd55fdead871e5450b1b350697))
* **aidd-refine:** give shadow-areas a router, a report contract and one home per fact ([e4c1d4f](https://github.com/ai-driven-dev/framework/commit/e4c1d4f5cfa2817e97bc9e632f76c54fbca78ffe))
* **cli:** one owner for each rule, helper and adapter part after the merge wave ([#1398](https://github.com/ai-driven-dev/framework/issues/1398)) ([31034ca](https://github.com/ai-driven-dev/framework/commit/31034cacaebfd7369f78d422f9a545399992ef58))
* **framework:** delete the content scripts the contracts replaced ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([522d4b9](https://github.com/ai-driven-dev/framework/commit/522d4b9809160148a5965d6f27ee0188a28c6838))
* **framework:** drop the rules another rule covers ([f0a3a74](https://github.com/ai-driven-dev/framework/commit/f0a3a7427a62f4430836f4761b7f27d93282c052))
* **framework:** drop the unused scaffold engine file and its copies ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([54024d3](https://github.com/ai-driven-dev/framework/commit/54024d3fe314eb844c077c4a528a92d26fa1b9aa))
* **framework:** drop unused engine options and tighten contract loading ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([ab232ba](https://github.com/ai-driven-dev/framework/commit/ab232ba19d67f78b492e8b96214f69843f1d6143))
* **framework:** leave the continuation Stop guard to the host adapter ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([8b69f1e](https://github.com/ai-driven-dev/framework/commit/8b69f1e183e278246ea350807db94158e3cfa2ba))
* **framework:** match watch globs with the engine's glob ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([a4a3199](https://github.com/ai-driven-dev/framework/commit/a4a319955aeae0268c0de555f903fbc1a6cf0d7a))
* **framework:** move contract checks to scripts/check, contracts name their targets ([422923f](https://github.com/ai-driven-dev/framework/commit/422923f44849fb9910e7a4b542b9da5f36c6c491))
* **framework:** move the hooks contract out of 08-hook-generate ([ad63ad5](https://github.com/ai-driven-dev/framework/commit/ad63ad5cbc0d75cea16999e6a38023a7f85c0e62))
* **framework:** one hook engine per plugin, sync writes host.cjs ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([f6f68b5](https://github.com/ai-driven-dev/framework/commit/f6f68b57fd67508c31046d145cca5b090d4b681f))
* **framework:** surface crashes, tidy the engine, rename contract files ([972cbb1](https://github.com/ai-driven-dev/framework/commit/972cbb1979cb6f9d6628e859edb22a8e5ea106de))
* **hooks:** one owner for the hooks state folder ([#1392](https://github.com/ai-driven-dev/framework/issues/1392)) ([dee7be2](https://github.com/ai-driven-dev/framework/commit/dee7be204055174a136d48d9511cec8d8fbd3a8e))
* **scripts:** drop the dead retired key from the contract engine ([#1149](https://github.com/ai-driven-dev/framework/issues/1149)) ([1fb2a6f](https://github.com/ai-driven-dev/framework/commit/1fb2a6facb0dc2adb3827182110e90a3479a8cf6))
* **scripts:** lean, self-checking contract format, documented once ([#1357](https://github.com/ai-driven-dev/framework/issues/1357)) ([033b59e](https://github.com/ai-driven-dev/framework/commit/033b59e3e6846ac68db40b79bdc4fb73adbfdb50))

## [2.11.0](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.10.0...aidd-context-v2.11.0) (2026-11-13)


### Features

* **aidd-context:** add the memory block to a picked tool's file, and keep the engine closed ([21399af](https://github.com/ai-driven-dev/framework/commit/21399afda7300198cb2fcbd81c7603bac64b21b9))
* **aidd-context:** build project memory from a checked fact sheet and refresh it from what changed ([48b5d46](https://github.com/ai-driven-dev/framework/commit/48b5d469e87b14f000a31f8e83e73a90394b6fb7))
* **aidd-context:** check prints its findings, refresh syncs, a misplaced file is offered a move ([baa2feb](https://github.com/ai-driven-dev/framework/commit/baa2feb6426af9e2566e78f859cb5aec077158e7))
* **aidd-context:** give the project brief its users, journey and business rules, and count the load ([b0e7e09](https://github.com/ai-driven-dev/framework/commit/b0e7e09212599816b90405060c1bdcea19e41d0c))
* **aidd-context:** give the project memory skill a script for its deterministic steps ([1e10df6](https://github.com/ai-driven-dev/framework/commit/1e10df621b959c5321b529fcdfeab42fe303027f))
* **aidd-context:** hand a written memory file's problems back to the model after each write ([b096048](https://github.com/ai-driven-dev/framework/commit/b096048ea03eeed0a627147322fbc378b446463c))
* **aidd-context:** lint memory bank files rule by rule from a command ([43d0f0d](https://github.com/ai-driven-dev/framework/commit/43d0f0d29d397f3e7bd26efacd5d8f3506485d92))
* **aidd-context:** lint memory files and hand a write's own errors back to the model ([2e808b6](https://github.com/ai-driven-dev/framework/commit/2e808b6444aa7872383630a55d794d3dc8a41b9a))
* **aidd-context:** one memory entry on the hook contract ([76d6351](https://github.com/ai-driven-dev/framework/commit/76d63510706d332c495a287e9cfc7b296367591d))
* **aidd-context:** one memory rule table and counts of any things ([4f5dc4c](https://github.com/ai-driven-dev/framework/commit/4f5dc4cda76c603fcfb707d961e269dfa77c9976))
* **aidd-context:** one shared hook library for dead paths, shell writes and the findings format ([51138e4](https://github.com/ai-driven-dev/framework/commit/51138e4828d15db4a90e8b6dddbe1415dfcb18c7))
* **aidd-context:** point the plan's reply at the numbers in the details ([790f302](https://github.com/ai-driven-dev/framework/commit/790f302281f9d47b571504d34701efed440b908d))
* **aidd-context:** print the memory plan and read the reply in the engine ([f09c744](https://github.com/ai-driven-dev/framework/commit/f09c744c338e2177282c9c55245351a64da8404c))
* **aidd-context:** print the memory report in the engine, lost lines first ([83ae6de](https://github.com/ai-driven-dev/framework/commit/83ae6de6911c788a0b25231846711688a659d3ce))
* **aidd-context:** refresh AGENTS.md for antigravity and map its .agents/ surfaces ([7cfbeb5](https://github.com/ai-driven-dev/framework/commit/7cfbeb5a91fbc911cbb4e0961573ebe188271c2a)), closes [#511](https://github.com/ai-driven-dev/framework/issues/511)
* **aidd-context:** require an unfilled memory slot once at the turn end ([e9b2be9](https://github.com/ai-driven-dev/framework/commit/e9b2be94c0a0ab431e726302848b288fad7092cc))
* **aidd-context:** route project memory facts through one checked sheet ([6a956ff](https://github.com/ai-driven-dev/framework/commit/6a956ffcfdfe13bd017b438c16ee4653d4804a32))
* **aidd-context:** show in the plan summary each line a remove or replace makes disappear ([28581f5](https://github.com/ai-driven-dev/framework/commit/28581f546ed89981fb5ba7d3906476b518e805a1))
* **aidd-context:** show the memory plan as one line per item, the whole of it in a file ([ada0156](https://github.com/ai-driven-dev/framework/commit/ada015600669625d148bd33ea5308ce2e65c1c9f))
* **aidd-context:** show the project memory plan and report in plain words ([a824fec](https://github.com/ai-driven-dev/framework/commit/a824fec0a6bea055485b924fc173c60c0bd73e12))
* **aidd-context:** start a memory refresh from what changed since the bank was written ([4a327fd](https://github.com/ai-driven-dev/framework/commit/4a327fd7001009e09109831179878d173c1fb89d))
* **aidd-context:** sum up the memory plan in counts, and fold a folder of files in the report ([5a9377e](https://github.com/ai-driven-dev/framework/commit/5a9377e1c70ef4d0eae709d2371ce6b80272d710))
* **aidd-context:** take each command and convention from the file that defines it ([384c591](https://github.com/ai-driven-dev/framework/commit/384c5916b5542e497d045ed09162e4e9ca8590b8))
* **aidd-context:** tell the model at the turn end which memory lines were lost ([91e6f45](https://github.com/ai-driven-dev/framework/commit/91e6f450943dec36e3f621f1309557f9dc2839e3))
* **cli:** host events carry the text each write put in a file ([810c8a1](https://github.com/ai-driven-dev/framework/commit/810c8a1d9f7b7f2839b689f681366345e0e40fdd))
* **cli:** one host adapter per tool, placed at build time ([7fa8e6b](https://github.com/ai-driven-dev/framework/commit/7fa8e6b364f7f9ed45e4bf6ad1e330849f5679dc))
* **context:** simplify service setup and connection checks ([4b2b63d](https://github.com/ai-driven-dev/framework/commit/4b2b63d2dada7c0070aa6c65b8f778dc6396c04a))
* **framework:** ship generic sub-agents across six hosts ([#1027](https://github.com/ai-driven-dev/framework/issues/1027)) ([7c67ca3](https://github.com/ai-driven-dev/framework/commit/7c67ca37a19dc30b8ba8933f7561f79e91736e2b))


### Bug Fixes

* **aidd-context:** a group prints an excerpt only when all its members share it ([4c8630d](https://github.com/ai-driven-dev/framework/commit/4c8630d40cc857134899ad03a8c346768864b75d))
* **aidd-context:** a merge never removes the former file without approval ([d438ddd](https://github.com/ai-driven-dev/framework/commit/d438ddde47669a0d1e8543a3149c4c41a29a6193))
* **aidd-context:** a rule that blocks is an error, never a capped warning ([18912fc](https://github.com/ai-driven-dev/framework/commit/18912fc4c190b2fe9601d573f31f226a3e70b140))
* **aidd-context:** accept an older bank's file names in the memory check ([cdc7e55](https://github.com/ai-driven-dev/framework/commit/cdc7e5570fcdffd30cd8a76bde5afdc03410f7a7))
* **aidd-context:** answer only what a write produced, and stay silent when a rule fails ([e849332](https://github.com/ai-driven-dev/framework/commit/e849332e2f5f7e5649433cb566582107d5412a7a))
* **aidd-context:** blame a write only for the lines it changed, and leave missing files to check ([325935e](https://github.com/ai-driven-dev/framework/commit/325935e046da711b7eff944c8e5e0dbf01989cee))
* **aidd-context:** bound the shell write reader and keep dead paths inside the project ([aadc9f4](https://github.com/ai-driven-dev/framework/commit/aadc9f45004a9d0bbd1a5568178ed79240ad71e0))
* **aidd-context:** check a bank set up after a turn that ended with none ([dbf7f66](https://github.com/ai-driven-dev/framework/commit/dbf7f661245f130a3537fdf597ff670fdf5825fd))
* **aidd-context:** check reviews only the bank's own files and has its own route ([8330f65](https://github.com/ai-driven-dev/framework/commit/8330f65ebbc44a49255d738addcfea4e95a51c97))
* **aidd-context:** compare the bank to the plan's own snapshot, and drop the turn-end git check ([479236c](https://github.com/ai-driven-dev/framework/commit/479236cdf97e12324089230bfeb3e71368db1fdf))
* **aidd-context:** count a memory line lost by the facts it held, not by its wrapping ([e4c3610](https://github.com/ai-driven-dev/framework/commit/e4c3610c231daca2dfbd7985539bef5285a1f16c))
* **aidd-context:** count no table header as a lost fact ([65513d1](https://github.com/ai-driven-dev/framework/commit/65513d1bc1ad7427f3402bd70d98d9f835d251bc))
* **aidd-context:** do not count the lines of an approved move out of the bank as lost ([f278f9a](https://github.com/ai-driven-dev/framework/commit/f278f9ae40a25388b9a79e88acb5b10dbef60b26))
* **aidd-context:** find the memory engine by one lookup, and check lints only the bank's own files ([210ada0](https://github.com/ai-driven-dev/framework/commit/210ada07ec243b3d58927e4d56c6f7b6e1c23780))
* **aidd-context:** flag only dates as stale in project memory ([f749551](https://github.com/ai-driven-dev/framework/commit/f749551ccd9bb523bb4ceed7cb80e716913da071))
* **aidd-context:** hold and inform only on text the turn wrote, keep team block lines ([17a2faa](https://github.com/ai-driven-dev/framework/commit/17a2faac45b0f1b80eff6a1c607915e07f2dde8e))
* **aidd-context:** keep a memory file where the team put it ([db4530f](https://github.com/ai-driven-dev/framework/commit/db4530fd01aae3d2151e782aea77bc52f388d245))
* **aidd-context:** keep Antigravity guidance minimal and host-specific ([46a3bd2](https://github.com/ai-driven-dev/framework/commit/46a3bd2cfc2e802d37c42f0d5a04757ad9653a13)), closes [#511](https://github.com/ai-driven-dev/framework/issues/511)
* **aidd-context:** keep every sourced fact a project memory scan finds ([9cd41cc](https://github.com/ai-driven-dev/framework/commit/9cd41cc265ab7087d6ce0c596d58fb9b4735f97e))
* **aidd-context:** keep refresh's review and approval steps in reach of a small model ([2fc014c](https://github.com/ai-driven-dev/framework/commit/2fc014c265b966c813027270b94185d3f05b47d1))
* **aidd-context:** keep the count rule to counts that drift ([5b1f7e3](https://github.com/ai-driven-dev/framework/commit/5b1f7e35297da81995464fb5ebc48a6db00c68ea))
* **aidd-context:** keep the memory hook's answer surgical and see shell writes ([874e410](https://github.com/ai-driven-dev/framework/commit/874e410823d256a0cc6b976d5ee01a13f841119f)), closes [#1141](https://github.com/ai-driven-dev/framework/issues/1141)
* **aidd-context:** keep the plan's first snapshot once the sheet is answered ([49a707f](https://github.com/ai-driven-dev/framework/commit/49a707f66c25706a01fcf3ae2bf2639f162caeda))
* **aidd-context:** keep the reader rules' scope and the facts the tables lost ([f6d701a](https://github.com/ai-driven-dev/framework/commit/f6d701ab4abc85ae80be2ec24e9372e9f331ffac))
* **aidd-context:** keep the session's bank snapshot in the project's AIDD cache ([cb229d6](https://github.com/ai-driven-dev/framework/commit/cb229d6c152b5de021a330a952fc9911b0c1b441))
* **aidd-context:** keep the session's bank snapshot in the repository's git folder ([5749bcd](https://github.com/ai-driven-dev/framework/commit/5749bcdedca20e19e3fe8de7ebe12b60a2d4d8ae))
* **aidd-context:** let a fact quote a table row, and count no heading as a lost fact ([41f38c1](https://github.com/ai-driven-dev/framework/commit/41f38c1f9f651d3720b304461d7cf1df12160464))
* **aidd-context:** let a memory refresh wire a new tool ([3aed633](https://github.com/ai-driven-dev/framework/commit/3aed633c9a0c28ef9ef54213b097aa60c22b58ab))
* **aidd-context:** let cursor deletes reach the memory hook ([95d2e40](https://github.com/ai-driven-dev/framework/commit/95d2e40852bc246f885562473957808fef23514b))
* **aidd-context:** let the skill check the memory it writes, keep the hook to block sync ([1cd3b3b](https://github.com/ai-driven-dev/framework/commit/1cd3b3bd22e1daeb649a84c14c59685b68c4ad4c))
* **aidd-context:** lint at the turn end only the memory lines the turn wrote ([8663a59](https://github.com/ai-driven-dev/framework/commit/8663a5945edc3c9791b28e86a1ea55cd34b0c7fd))
* **aidd-context:** list every lost memory line and let the person decide which to restore ([f50f197](https://github.com/ai-driven-dev/framework/commit/f50f197745f554d4f7c5f41c4566bbe010faad58))
* **aidd-context:** list the absent always files in the memory plan ([560a106](https://github.com/ai-driven-dev/framework/commit/560a1064f6cc9252ceebc01fc71bdd164dac1d96))
* **aidd-context:** match a shell write's line after its escapes are undone ([9564a56](https://github.com/ai-driven-dev/framework/commit/9564a564c883ae8c16560890805420a2fed7a570)), closes [#1141](https://github.com/ai-driven-dev/framework/issues/1141)
* **aidd-context:** merge each former template where its questions went ([b9ee25f](https://github.com/ai-driven-dev/framework/commit/b9ee25f0b2c018f8a024dc6c1216b803a9c0cd78))
* **aidd-context:** name the --add fix when a memory sync finds no block ([03d146f](https://github.com/ai-driven-dev/framework/commit/03d146feaee7b4753ad8cd3195e8b0f0c4c91e0e))
* **aidd-context:** name the packages in project memory, never count them ([c39fe34](https://github.com/ai-driven-dev/framework/commit/c39fe34ed52185d5192afabc91ed6831d4d11c7a))
* **aidd-context:** name where the readme and install guide live ([4d2fa06](https://github.com/ai-driven-dev/framework/commit/4d2fa06dd264cea85265f7fc24c50fa88c674aa9))
* **aidd-context:** never flag legitimate memory content and never fail a sync silently ([7e5c593](https://github.com/ai-driven-dev/framework/commit/7e5c593171c04abc8800458e96e84877f5f6c1b6))
* **aidd-context:** read an approved move on both sides, find the engine from the skill ([4e2742b](https://github.com/ai-driven-dev/framework/commit/4e2742bc2ac0893c851df80176968d9dadd7fc29))
* **aidd-context:** read powershell cmdlets that write as shell writes ([ee81d91](https://github.com/ai-driven-dev/framework/commit/ee81d913540bcbc0f850c58a19179fbf9562c433))
* **aidd-context:** read rmdir as a shell write ([80c9cc0](https://github.com/ai-driven-dev/framework/commit/80c9cc0d8af7da97016a8f9246d67ef953a05304))
* **aidd-context:** read shell subcommands that only touch the index as reads ([d84084c](https://github.com/ai-driven-dev/framework/commit/d84084cef0ac1e6c61edcbeaa35be5394c46a93a))
* **aidd-context:** read shell writes outside quotes and at command position ([a3529a3](https://github.com/ai-driven-dev/framework/commit/a3529a363b57815f7534305302daab4718928522))
* **aidd-context:** refuse to plan a sheet the person already answered ([22fb0b8](https://github.com/ai-driven-dev/framework/commit/22fb0b816e7dc075b44d495effe61edd0cd5684f))
* **aidd-context:** reply with the memory report as the last step that runs ([9c504d5](https://github.com/ai-driven-dev/framework/commit/9c504d5128e794b5852fa0504ceacd1224746e0b))
* **aidd-context:** report a shell write's own error once and isolate hook state on Windows ([3846aa5](https://github.com/ai-driven-dev/framework/commit/3846aa562c24c50346d803ff481c14d1e07f6a36))
* **aidd-context:** report at the turn end a long changed file and a context file left unsynced ([52ff257](https://github.com/ai-driven-dev/framework/commit/52ff25712d0e3a91cbb9161b096e6015622772af))
* **aidd-context:** report only the lines a write put in the file ([026ddac](https://github.com/ai-driven-dev/framework/commit/026ddacb73ff55b49acd333ee66e013a08e4e584))
* **aidd-context:** report only what a shell write wrote, and list .cjs hooks ([4b1c773](https://github.com/ai-driven-dev/framework/commit/4b1c773eb8e128c350210715693aae2dd3582c57)), closes [#1141](https://github.com/ai-driven-dev/framework/issues/1141)
* **aidd-context:** resolve dead paths from the repository root, inform on a team's memory folder ([22fb2f0](https://github.com/ai-driven-dev/framework/commit/22fb2f069c4b31d1aebfb89055f53505a2acaa08))
* **aidd-context:** restore the memory questions the lean templates dropped ([8f6a75f](https://github.com/ai-driven-dev/framework/commit/8f6a75f47430cf8abfb8b10215c0819c81b178f1))
* **aidd-context:** show each memory change in a diff block, quote a removed file whole ([ad07a2f](https://github.com/ai-driven-dev/framework/commit/ad07a2f28f2f73d511bc8c069b44880546e526eb))
* **aidd-context:** show memory additions as they will read, numbered plainly ([25f0d51](https://github.com/ai-driven-dev/framework/commit/25f0d51910f21f0b6a4b3267aaf9f8f4b3cd4177))
* **aidd-context:** show memory changes as a diff, set questions apart, leave the blocks unreported ([2b30137](https://github.com/ai-driven-dev/framework/commit/2b3013715c5fb5950255acf0484f4aab2c786646))
* **aidd-context:** show memory deletions apart, and report with the plan's numbers ([a26bf6d](https://github.com/ai-driven-dev/framework/commit/a26bf6dbe652959816c3ef51b68fa6d4bf1114a7))
* **aidd-context:** stop on the project memory sheet until the person answers ([62a3e58](https://github.com/ai-driven-dev/framework/commit/62a3e58fd9d95bb04cc3b547c1d6265fc901579a))
* **aidd-context:** tell the model beside the plan and report to send them as they are ([dea7d93](https://github.com/ai-driven-dev/framework/commit/dea7d930e3d7d4c9a8d5a5d57f884f13569c77f4))
* **aidd-context:** treat a sheet with no fact line as a bank that is current ([9b7e969](https://github.com/ai-driven-dev/framework/commit/9b7e96938d4f8d63dac3438040723252817be7df))
* **aidd-context:** word the send order so it holds whatever stream comes first ([25e25a0](https://github.com/ai-driven-dev/framework/commit/25e25a0dc8a3da7da58ebfbfaf943a26504e9809))
* **aidd-context:** write each memory file at the bank root and close phase 16 ([b33cd2b](https://github.com/ai-driven-dev/framework/commit/b33cd2b49a8c98c711d26135be4045f6b8547640))
* **cli:** hand a hook's problems back to the model on OpenCode, Kilo and Copilot ([#1134](https://github.com/ai-driven-dev/framework/issues/1134)) ([4665c22](https://github.com/ai-driven-dev/framework/commit/4665c2241189c9f8b73fec5b36beff10188ea1db))
* **cli:** host adapters ask once at stop and keep cwd at the session root ([153abbe](https://github.com/ai-driven-dev/framework/commit/153abbef90694211e12e02552b5603e6bfdb9670))
* **framework:** name lifecycle hooks ([bb9f73d](https://github.com/ai-driven-dev/framework/commit/bb9f73ddaa337eecbb0758ddf430e11dc8ad9f55))
* name lifecycle hooks in Codex ([3a2142e](https://github.com/ai-driven-dev/framework/commit/3a2142eec9907052fe438fbdbeae0d510c487d62))


### Miscellaneous

* **cli:** carry validated Antigravity contract fixes ([a300a45](https://github.com/ai-driven-dev/framework/commit/a300a4569b13281917dbbc4e3ca71344a6c1441b))


### Documentation

* **aidd-context:** anchor the engine lookup at the project root ([683f5d8](https://github.com/ai-driven-dev/framework/commit/683f5d8807866ac010f3f306497df21e324a68fb))
* **aidd-context:** clarify Antigravity include size checks ([2fbf66c](https://github.com/ai-driven-dev/framework/commit/2fbf66cf2385d0b7e7ac37d06d2d060a827f0623))
* **aidd-context:** clarify generated hook scope ([455991e](https://github.com/ai-driven-dev/framework/commit/455991e70f78c4c29a13fab47ff4d69fb1f77519))
* **aidd-context:** keep cli as the access mode, the command in memory ([8042736](https://github.com/ai-driven-dev/framework/commit/8042736726c24d3aa4c3b72f93c8c935d28f4623))
* **aidd-context:** keep in the answers table only what the engine does not say ([acc9ccd](https://github.com/ai-driven-dev/framework/commit/acc9ccd341fd0bdc09e9a5ceaa002c061b8abebb))
* **aidd-context:** name the rules a user's own line is exempt from ([d1dfd24](https://github.com/ai-driven-dev/framework/commit/d1dfd2476ff42e9acd400b7185489479f917c052))
* **aidd-context:** point to access report asset ([c46e239](https://github.com/ai-driven-dev/framework/commit/c46e239e6b34c6d04b9cd5f0f4ec442d3f7de093))
* **aidd-context:** preserve existing guidance when adding antigravity ([02fa491](https://github.com/ai-driven-dev/framework/commit/02fa49135948e1b4c195d89e7189f81460e604e5))
* **aidd-context:** probe a terminal access by the command it names ([43b5546](https://github.com/ai-driven-dev/framework/commit/43b5546ca67d5b8b73159ee23bdff4d907a82a65))
* **aidd-context:** propagate lean guidance through the stack ([9d7ce01](https://github.com/ai-driven-dev/framework/commit/9d7ce011f355900d068aeef0ea06c68f9f6fba34))
* **aidd-context:** propagate restored guidance through the stack ([b109d7d](https://github.com/ai-driven-dev/framework/commit/b109d7d90c997d78e158212b7a6b09b832b2aa8a))
* **aidd-context:** record a terminal access by its command ([6c14240](https://github.com/ai-driven-dev/framework/commit/6c14240c27c8e8ddae5b678a0612ed5efb619bce))
* **aidd-context:** remove aiddy installation guide ([#1157](https://github.com/ai-driven-dev/framework/issues/1157)) ([3304634](https://github.com/ai-driven-dev/framework/commit/33046340352f22f21e8b0bb21b081d613df5a69f))
* **aidd-context:** say the memory hook loads at session start and guards at turn end ([a4ebd2b](https://github.com/ai-driven-dev/framework/commit/a4ebd2bbeaa6fd3d2d65b902a8b4cf0abac441ff))
* **aidd-context:** say when the memory hook runs and what it does ([8d3caf5](https://github.com/ai-driven-dev/framework/commit/8d3caf578c21912351401a4f2e128a9811cf708f))
* **aidd-context:** shorten the project-memory skill text to the limits it sets for memory ([120b3f3](https://github.com/ai-driven-dev/framework/commit/120b3f30ad884cc9167dd5ab722b033a60b8ef4b))
* **aidd-context:** state each hook mechanism once ([46ed32e](https://github.com/ai-driven-dev/framework/commit/46ed32e6d5562deccaaf101b19f523f43dae1e98))
* **aidd-context:** state the memory rules as built and name every framework hook ([4d85543](https://github.com/ai-driven-dev/framework/commit/4d85543269424bcc98a5d46b161b97a757536bea))
* **aidd-context:** state when each access status applies ([6b634c7](https://github.com/ai-driven-dev/framework/commit/6b634c7934576b688317eb392155b84d1c543f38))
* **aidd-context:** trim tool guidance to required contracts ([54b5309](https://github.com/ai-driven-dev/framework/commit/54b5309e0f9361a067723bc9630719c5fdd15de6))
* **aidd-context:** write the project memory docs as tables, and fix the guide ([138cc24](https://github.com/ai-driven-dev/framework/commit/138cc240d31db9a180a48af6b037b6faf9bc8acd))
* list antigravity cli as a supported flat host, with a local runtime smoke ([bebfd1a](https://github.com/ai-driven-dev/framework/commit/bebfd1a570fd47a761948bea510c2c4c4d09b82d))
* rewrite the documentation set by audience ([#1131](https://github.com/ai-driven-dev/framework/issues/1131)) ([b90bffa](https://github.com/ai-driven-dev/framework/commit/b90bffada166c69f4e3952dd5e56abfcad540264))
* scope the hook contract to the hooks on it, and make hook intent real per tool ([434601e](https://github.com/ai-driven-dev/framework/commit/434601e379293a656769961556b9d770884cb14a))
* write the hook contract where it lasts, and keep user hooks free ([f2eb396](https://github.com/ai-driven-dev/framework/commit/f2eb39619bd1da2b622025b0b60244ef306b23b6))


### Refactoring

* **aidd-context:** call the plan by its name, send the reconcile offer with the report ([799effe](https://github.com/ai-driven-dev/framework/commit/799effed0ff0763e9b5d925858fae8230c406b63))
* **aidd-context:** check the memory at the turn end, keep only judgment in the skill ([40fa8ff](https://github.com/ai-driven-dev/framework/commit/40fa8ff2d05c812450f7b50f26f88541cc7cc50e))
* **aidd-context:** clean the memory engine and fix what real refreshes showed ([f23d853](https://github.com/ai-driven-dev/framework/commit/f23d85370221fab41366239c8295e83834c731e8))
* **aidd-context:** cut the project memory skill's duplicate and contradicting rules ([e36a878](https://github.com/ai-driven-dev/framework/commit/e36a878a56f5f181b6ffee6ef3a31a227b196294))
* **aidd-context:** dispatch the memory engine's commands from one table ([bcc631f](https://github.com/ai-driven-dev/framework/commit/bcc631f0ddce33aa492f29c71c24b1ec9e97d928))
* **aidd-context:** drop sync's block adding, which no skill calls ([875435b](https://github.com/ai-driven-dev/framework/commit/875435becfb716bbde2ac49165eba2b4687ff5de))
* **aidd-context:** drop the fact sheet block nothing reads, and stop counting warnings ([c06c7ba](https://github.com/ai-driven-dev/framework/commit/c06c7baf583786885d5b7c59febab85c38c9527d))
* **aidd-context:** drop the facts and vanished commands the skill no longer runs ([dbfd25c](https://github.com/ai-driven-dev/framework/commit/dbfd25cccc6bec314ea9203f8eb7dae5a53c336d))
* **aidd-context:** drop the memory turn-end check, check stays the only gate ([9dac78d](https://github.com/ai-driven-dev/framework/commit/9dac78d5649bfe78ae1b83b1d548e85d779885ec))
* **aidd-context:** keep in the shared hook lib only what both plugins call ([52d0842](https://github.com/ai-driven-dev/framework/commit/52d08426c89a23e448f7e811d9708fbfc8c03f90))
* **aidd-context:** keep the project memory templates in one folder ([0d4e198](https://github.com/ai-driven-dev/framework/commit/0d4e198980084639b4553ed679593e8cf52fd71e))
* **aidd-context:** lean project memory, one hook contract and one hook path in the CLI ([05f0bce](https://github.com/ai-driven-dev/framework/commit/05f0bce8444891a9df6c717431ddeea7f0e23a3b))
* **aidd-context:** lean the project memory skill to the router shape ([bdf830f](https://github.com/ai-driven-dev/framework/commit/bdf830fbba5487bc3f50b61f3cf963bd6bf928ce))
* **aidd-context:** let the hook run only load and guard, the skill run its script ([9d7301c](https://github.com/ai-driven-dev/framework/commit/9d7301c60d08fd0ac4391321660c3d28dac4f188))
* **aidd-context:** link each project memory step to its reference by name ([7344c8e](https://github.com/ai-driven-dev/framework/commit/7344c8e3a69b5df0adf02f43d00645080b543311))
* **aidd-context:** memory skill references as tables ([3122418](https://github.com/ai-driven-dev/framework/commit/3122418cd264c580a3d91f2f5c1c5c852ff4cc99))
* **aidd-context:** move the memory lint into the skill, drop the lost-lines guard ([e68f07d](https://github.com/ai-driven-dev/framework/commit/e68f07db92d3952429d5be3f657f199f5bcda85b))
* **aidd-context:** name each memory file by what it holds ([7c44992](https://github.com/ai-driven-dev/framework/commit/7c4499273aa135f8edd4f4553b52affc32e27ee6))
* **aidd-context:** name the dialogue library by what it holds, cut comments to the minimum ([750b832](https://github.com/ai-driven-dev/framework/commit/750b83212b92a2af101987eb66bef4c1d9cbeb55))
* **aidd-context:** name the memory hook's goal, load or guard, and format findings locally ([200f118](https://github.com/ai-driven-dev/framework/commit/200f1189cac9498a45a4136d5405987035dd3c07))
* **aidd-context:** name what changed by path only, on any stack ([3aed5a4](https://github.com/ai-driven-dev/framework/commit/3aed5a4bbda911a0e96e8a9f6d49e41ceb3ac312))
* **aidd-context:** one capability table for what the memory skill writes ([fb9c521](https://github.com/ai-driven-dev/framework/commit/fb9c521d06b55e0369c01897607b319490141d64))
* **aidd-context:** one memory entry, and a refresh that reviews the whole bank ([4e52ae7](https://github.com/ai-driven-dev/framework/commit/4e52ae7154b0723de07823085686e1331d734f4f))
* **aidd-context:** rebuild the memory templates ([fe3ea73](https://github.com/ai-driven-dev/framework/commit/fe3ea73beee5f028783d6113757638ccb7ebaafd))
* **aidd-context:** shorten the project memory write step ([7f7948b](https://github.com/ai-driven-dev/framework/commit/7f7948b8950f4667c1624b17bd040db4e4af886e))
* **aidd-context:** split the plan and the report into their own files, cut comments to one line ([05720c1](https://github.com/ai-driven-dev/framework/commit/05720c1e57318682539dc584750832e0aae384fd))
* **aidd-context:** stop sync from keeping a file list in the memory README ([7e8714d](https://github.com/ai-driven-dev/framework/commit/7e8714d085ca6a6daad303cee276adf9d36c686e))
* **aidd-context:** write the project memory actions as plain numbered steps ([557ecf7](https://github.com/ai-driven-dev/framework/commit/557ecf77bd3651dcfc1b501ab490649afb1cea3a))
* **aidd-context:** write the project memory assets as templates and its references as tables ([bf83d69](https://github.com/ai-driven-dev/framework/commit/bf83d69c8125d6f19ffa014a889e93134fa7da36))

## [2.10.0](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.9.0...aidd-context-v2.10.0) (2026-10-26)


### Features

* **aidd-context:** assess existing rules before writing ([#1006](https://github.com/ai-driven-dev/framework/issues/1006)) ([708eefa](https://github.com/ai-driven-dev/framework/commit/708eefad4e5125cc2795c6c4cf2ef446fab81ffa))


### Documentation

* **aidd-context:** ask the project memory for its tickets and hooks ([#1066](https://github.com/ai-driven-dev/framework/issues/1066)) ([160caf3](https://github.com/ai-driven-dev/framework/commit/160caf3f84b9cd21eafefa03c763e6b85ff43153))

## [2.9.0](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.8.1...aidd-context-v2.9.0) (2026-10-16)


### Features

* **aidd-orchestrator:** add an interactive SDLC mode ([#967](https://github.com/ai-driven-dev/framework/issues/967)) ([c5ac56b](https://github.com/ai-driven-dev/framework/commit/c5ac56bed2fb791042de060e1db8e1d9b97da18e))


### Bug Fixes

* **aidd-context:** generate rules through a standalone skill script ([#979](https://github.com/ai-driven-dev/framework/issues/979)) ([c827990](https://github.com/ai-driven-dev/framework/commit/c827990ff483a4bcba11185c8e069c3fb5ca36f2)), closes [#913](https://github.com/ai-driven-dev/framework/issues/913)
* **aidd-context:** keep memory readme links relative on windows ([#987](https://github.com/ai-driven-dev/framework/issues/987)) ([4205484](https://github.com/ai-driven-dev/framework/commit/4205484062fa4e1a1be912a0e4ddca0ef4afe84f)), closes [#986](https://github.com/ai-driven-dev/framework/issues/986)
* **cli:** preserve noninteractive git fetches with simple-git v4 ([4ffbc0a](https://github.com/ai-driven-dev/framework/commit/4ffbc0a2f96a679b403d5eaa3f9c74c36bc5138e))
* **framework:** close the architecture guard's three recorded gaps ([#1005](https://github.com/ai-driven-dev/framework/issues/1005)) ([4140a53](https://github.com/ai-driven-dev/framework/commit/4140a53902774e0448651a8549cdd488e12947ec)), closes [#884](https://github.com/ai-driven-dev/framework/issues/884)
* **framework:** leave model selection to the user ([#989](https://github.com/ai-driven-dev/framework/issues/989)) ([41e9169](https://github.com/ai-driven-dev/framework/commit/41e91691b5837a8c27475d0115725131bb53bf41))


### Documentation

* **aidd-context:** avoid revisiting completed answers ([f63c943](https://github.com/ai-driven-dev/framework/commit/f63c943041d3a0f72147f081c16ef84885f5cdbd))
* **aidd-context:** clarify simplicity and efficiency guidance ([1968392](https://github.com/ai-driven-dev/framework/commit/196839269252da414435ff58d8d9a319d0d7f3fd))
* **aidd-context:** expand the mcp and cli guide by usage ([#1015](https://github.com/ai-driven-dev/framework/issues/1015)) ([b688e40](https://github.com/ai-driven-dev/framework/commit/b688e40209a779fd20df1ad55791d8cdd6cce4c7))
* **aidd-context:** let rule generation cover OpenCode V1 ([#1009](https://github.com/ai-driven-dev/framework/issues/1009)) ([fd82072](https://github.com/ai-driven-dev/framework/commit/fd820724fb6563358a9619b1204678d851ce5fd4))
* **aidd-context:** preserve precision in concise instructions ([48a92c5](https://github.com/ai-driven-dev/framework/commit/48a92c54ddd2efbf2bec7e9eb451880d7fc8d083))
* **aidd-context:** recognize insults as frustration signals ([6507957](https://github.com/ai-driven-dev/framework/commit/6507957ea3b8c217eec0ecbb849a54b41e890f90))
* **aidd-context:** reduce cognitive load in agents instructions ([7f0b344](https://github.com/ai-driven-dev/framework/commit/7f0b344b4ae37c083aa9473e0e6347b196b630ef))
* **aidd-context:** reduce reader cognitive load ([c0c5a8d](https://github.com/ai-driven-dev/framework/commit/c0c5a8d47158064c956cc3eb5c859fa69af06e85))
* **aidd-context:** refine agent behavior and context guidance ([4b5065e](https://github.com/ai-driven-dev/framework/commit/4b5065e2fc1cdf0e7f82b1b505ab8b7444730af0))
* **aidd-context:** refine concise communication guidance ([cb8d0f0](https://github.com/ai-driven-dev/framework/commit/cb8d0f097f48b97eedd012fca9a753be1fa71811))
* **aidd-context:** restore memory loading conditions ([cef34df](https://github.com/ai-driven-dev/framework/commit/cef34df8d2e75f589f1902d657b349b29dc6ed30))
* **aidd-context:** retain intention in naming guidance ([b573fb3](https://github.com/ai-driven-dev/framework/commit/b573fb376056e60dfa02e9e6ac7f7ea76ed6f65c))
* **aidd-context:** shorten repeated file citations ([156f543](https://github.com/ai-driven-dev/framework/commit/156f54320849fcf4ee11cebbdcdb063ccf668c70))
* **aidd-context:** shorten repeated file citations ([18bc4f2](https://github.com/ai-driven-dev/framework/commit/18bc4f22d38ec95f4ed5e2c746f37b5b0f6f371a))

## [2.8.1](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.8.0...aidd-context-v2.8.1) (2026-09-24)


### Bug Fixes

* **aidd-context:** document Codex SessionEnd ([#905](https://github.com/ai-driven-dev/framework/issues/905)) ([758010a](https://github.com/ai-driven-dev/framework/commit/758010a6330a69fe06de0732ffb779bb941c68a6)), closes [#618](https://github.com/ai-driven-dev/framework/issues/618)

## [2.8.0](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.7.0...aidd-context-v2.8.0) (2026-09-09)


### Features

* **cli:** one shared framework source per machine, user scope and session telemetry ([#795](https://github.com/ai-driven-dev/framework/issues/795)) ([95bdbbc](https://github.com/ai-driven-dev/framework/commit/95bdbbc3328262b72f5fd2b8034bc9630bf02e2f))


### Miscellaneous

* **framework:** reshape the memory bank to its own templates ([#732](https://github.com/ai-driven-dev/framework/issues/732)) ([4fb582e](https://github.com/ai-driven-dev/framework/commit/4fb582e2408cb3cd3a90a83ddf6e2cc2f81dfb38))

## [2.7.0](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.6.2...aidd-context-v2.7.0) (2026-08-28)


### Features

* **aidd-context:** add retrospective lens to learn ([#712](https://github.com/ai-driven-dev/framework/issues/712)) ([5449b39](https://github.com/ai-driven-dev/framework/commit/5449b39b4eb1d6c9414aaff6c1de52fb1ae6b494))


### Bug Fixes

* **aidd-context:** load the project memory block in Claude Code ([#721](https://github.com/ai-driven-dev/framework/issues/721)) ([87304fb](https://github.com/ai-driven-dev/framework/commit/87304fbca9ce478131320e7e13d093917a05b8dd))

## [2.6.2](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.6.1...aidd-context-v2.6.2) (2026-08-14)


### Bug Fixes

* **aidd-context:** make 10-learn's recommendation step consistent ([#622](https://github.com/ai-driven-dev/framework/issues/622)) ([56bbb6e](https://github.com/ai-driven-dev/framework/commit/56bbb6e2d88e9d00e8bad304f59049709174389d))
* **aidd-context:** make 10-learn's recommendation step consistent and enforce scope ([56bbb6e](https://github.com/ai-driven-dev/framework/commit/56bbb6e2d88e9d00e8bad304f59049709174389d)), closes [#561](https://github.com/ai-driven-dev/framework/issues/561)


### Refactoring

* **aidd-context:** project memory shows what it would change before writing ([#633](https://github.com/ai-driven-dev/framework/issues/633)) ([a9d5b0b](https://github.com/ai-driven-dev/framework/commit/a9d5b0b20a4812857cff2e15c9f3dfe97456003b))

## [2.6.1](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.6.0...aidd-context-v2.6.1) (2026-08-07)


### Bug Fixes

* **framework:** leave a fenced block alone when normalising Process steps ([#604](https://github.com/ai-driven-dev/framework/issues/604)) ([019486f](https://github.com/ai-driven-dev/framework/commit/019486f5bc3ab0d91f43a527c05f9a16e322f03a))


### Refactoring

* **framework:** one home for the skill contract ([#601](https://github.com/ai-driven-dev/framework/issues/601)) ([415a777](https://github.com/ai-driven-dev/framework/commit/415a77706c84277036dc7470d6dc329f9abde1de))

## [2.6.0](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.5.0...aidd-context-v2.6.0) (2026-08-06)


### Features

* **aidd-pm:** keep a typed product backlog coherent whoever writes to it ([#582](https://github.com/ai-driven-dev/framework/issues/582)) ([fe0eebc](https://github.com/ai-driven-dev/framework/commit/fe0eebc5cf142e6668859f83dfe7ae4a38097435))
* **framework:** add QA and communication evaluations ([#512](https://github.com/ai-driven-dev/framework/issues/512)) ([871d192](https://github.com/ai-driven-dev/framework/commit/871d1926e9944af231b15951d54bfe6364234536))


### Refactoring

* **aidd-context:** citations are links at their point of use ([dc85562](https://github.com/ai-driven-dev/framework/commit/dc855624736645325ae49b2df9e9768bbf82320f))
* **orchestrator:** replace SDLC actions with protocols ([#517](https://github.com/ai-driven-dev/framework/issues/517)) ([ed81604](https://github.com/ai-driven-dev/framework/commit/ed816044709b2b7081cc00ad2103a8571bf0ad6c))
* **plugins:** action citations use markdown links, not @ ([c5da712](https://github.com/ai-driven-dev/framework/commit/c5da7126ef30354e17d4665300bd88481fc7c816))

## [2.5.0](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.4.1...aidd-context-v2.5.0) (2026-07-31)


### Features

* **aidd-pm:** add Product Brief discovery skill ([#551](https://github.com/ai-driven-dev/framework/issues/551)) ([d5e7224](https://github.com/ai-driven-dev/framework/commit/d5e72243f683bc57ea439f2571b410df8b332d69)), closes [#349](https://github.com/ai-driven-dev/framework/issues/349)

## [2.4.1](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.4.0...aidd-context-v2.4.1) (2026-07-22)


### Documentation

* **framework:** reposition readme as agnostic token-optimized framework ([#440](https://github.com/ai-driven-dev/framework/issues/440)) ([cfaf61b](https://github.com/ai-driven-dev/framework/commit/cfaf61ba2933c32b43393b819c9976ba0105ffe3))


### Refactoring

* **aidd-context:** action citations use markdown links, not @ ([7661980](https://github.com/ai-driven-dev/framework/commit/766198003bdd18c2f07564dcd8d2762d5c88bba4))
* **aidd-context:** restructure 10-learn into a 5-action router ([#455](https://github.com/ai-driven-dev/framework/issues/455)) ([8062400](https://github.com/ai-driven-dev/framework/commit/806240058e20b60bd417a23c0ca83829fc159414)), closes [#278](https://github.com/ai-driven-dev/framework/issues/278) [#419](https://github.com/ai-driven-dev/framework/issues/419)

## [2.4.0](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.3.2...aidd-context-v2.4.0) (2026-07-16)


### Features

* **aidd-context:** cook research and apply actions ([#439](https://github.com/ai-driven-dev/framework/issues/439)) ([b6cadaf](https://github.com/ai-driven-dev/framework/commit/b6cadaf9fb476203ceb91b8593785a01cd4d87d2))
* **aidd-context:** rebuild project-memory as three actions, verified on both hosts ([#442](https://github.com/ai-driven-dev/framework/issues/442)) ([90b41ed](https://github.com/ai-driven-dev/framework/commit/90b41ed00804982983099d925eacb31ad0b34633))


### Refactoring

* **aidd-context:** lighten skill authoring flows ([#444](https://github.com/ai-driven-dev/framework/issues/444)) ([3cf5928](https://github.com/ai-driven-dev/framework/commit/3cf59289ff12fef44888d42eac9c54cbe52cd997))

## [2.3.2](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.3.1...aidd-context-v2.3.2) (2026-07-13)


### Documentation

* **vcs:** add commit cycle guidelines for AI auto commits ([#397](https://github.com/ai-driven-dev/framework/issues/397)) ([5a70cce](https://github.com/ai-driven-dev/framework/commit/5a70cce7ab2aee9ea29953b5bc1711f6025a2ef0))

## [2.3.1](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.3.0...aidd-context-v2.3.1) (2026-07-10)


### Bug Fixes

* **aidd-context:** onboard shows the stack, and its keys are pressable ([#428](https://github.com/ai-driven-dev/framework/issues/428)) ([3719204](https://github.com/ai-driven-dev/framework/commit/371920437cd931feab0ba9e3f889f7b3df8028f0))

## [2.3.0](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.2.0...aidd-context-v2.3.0) (2026-07-10)


### Features

* **aidd-context:** rebuild onboard as a token-lean guided tutorial ([#425](https://github.com/ai-driven-dev/framework/issues/425)) ([5038985](https://github.com/ai-driven-dev/framework/commit/5038985fbda2f52a3066732d2e19df83b6e79cc1))


### Refactoring

* remove per-skill README.md mirrors ([#302](https://github.com/ai-driven-dev/framework/issues/302)) ([#396](https://github.com/ai-driven-dev/framework/issues/396)) ([1b94c3c](https://github.com/ai-driven-dev/framework/commit/1b94c3c0108c21eacfacf63f55fa7a24dc79d8dd))

## [2.2.0](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.1.1...aidd-context-v2.2.0) (2026-07-06)


### Features

* **aidd-context:** rebuild onboard as an AIDD project linter + runner ([fdf7ba5](https://github.com/ai-driven-dev/framework/commit/fdf7ba568c549c76033f3d0a30782904ddd588a5))
* **framework:** read action files before running, across all skills ([#389](https://github.com/ai-driven-dev/framework/issues/389)) ([9d592a6](https://github.com/ai-driven-dev/framework/commit/9d592a6d8c1ca3d0ac8f8aaf54e30e7186a8eb48))

## [2.1.1](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.1.0...aidd-context-v2.1.1) (2026-07-01)


### Refactoring

* **framework:** strict anti-slop templates and review redesign ([153ba42](https://github.com/ai-driven-dev/framework/commit/153ba42faff9177c66ebb97de4ea8d7512fc5b85))

## [2.1.0](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.0.1...aidd-context-v2.1.0) (2026-06-30)


### Features

* **onboard:** phase 1 — read-once loop with a session ledger ([c17d38c](https://github.com/ai-driven-dev/framework/commit/c17d38cd46b9d80ba8112687178433309b75e6b0))
* **onboard:** phase 2 — foundation gate, skippable ([2712c17](https://github.com/ai-driven-dev/framework/commit/2712c1764027fb1a42fa994805da756ec7c865cf))
* **onboard:** phases 3-4 — capability map + project-adapted menu ([8ec202b](https://github.com/ai-driven-dev/framework/commit/8ec202b796a3fb36191456c134cc42ea51d42497))
* **skills:** sync argument hints ([#296](https://github.com/ai-driven-dev/framework/issues/296)) ([5aa9216](https://github.com/ai-driven-dev/framework/commit/5aa92166cc80d74c79a1dab183224517c3fb1f49))


### Documentation

* **aidd-context:** unify and trim agent instruction template ([#329](https://github.com/ai-driven-dev/framework/issues/329)) ([d3fe2ac](https://github.com/ai-driven-dev/framework/commit/d3fe2ac4600858195300518cb2b5db9ab57bbc69))
* **framework:** add dominance checks to review and rules ([#313](https://github.com/ai-driven-dev/framework/issues/313)) ([80daf0d](https://github.com/ai-driven-dev/framework/commit/80daf0d5e6276417a1b61fadf63a3d5025d6fc32))
* **onboard:** refresh README for the snapshot+ledger+menu flow ([7bf212b](https://github.com/ai-driven-dev/framework/commit/7bf212b586c6ca4a5c0b5a9f81ba95d0483e5a1b))


### Refactoring

* **aidd-context:** dedupe project-memory templates and lighten actions ([#347](https://github.com/ai-driven-dev/framework/issues/347)) ([f2a252b](https://github.com/ai-driven-dev/framework/commit/f2a252ba6f0129d17bb71802bc40bdcf121a63c3))
* conform remaining skills to the authoring contract ([#334](https://github.com/ai-driven-dev/framework/issues/334)) ([dcc232a](https://github.com/ai-driven-dev/framework/commit/dcc232a5a7a7bcdf0c477b36399fd4d412685022))
* **framework:** executor/checker agents + SDLC orchestration redesign ([#314](https://github.com/ai-driven-dev/framework/issues/314)) ([7df7a34](https://github.com/ai-driven-dev/framework/commit/7df7a34dab251cd4190f76bb1cb031584bdea5bd))
* **onboard:** slim 03-act, drop colon from the description ([71e09ff](https://github.com/ai-driven-dev/framework/commit/71e09ff66962bb69adcd6285bf151e80fbd0dff1))
* **skills:** forbid colon and em dash in descriptions, codify in R5 ([1407a9a](https://github.com/ai-driven-dev/framework/commit/1407a9a996b4d705d8586512c533659d8c44d445))

## [2.0.1](https://github.com/ai-driven-dev/framework/compare/aidd-context-v2.0.0...aidd-context-v2.0.1) (2026-06-22)


### Documentation

* **aidd-context:** add explicit-scoped-includes rule (R13) to skill-generate ([#309](https://github.com/ai-driven-dev/framework/issues/309)) ([527e646](https://github.com/ai-driven-dev/framework/commit/527e6466c5052eb4f0a80739f3059c8f6dab1c41))

## [2.0.0](https://github.com/ai-driven-dev/framework/compare/aidd-context-v1.1.2...aidd-context-v2.0.0) (2026-06-19)


### ⚠ BREAKING CHANGES

* **framework:** auto-routing is removed. Skills are now manual-invoke only; the prompt-to-skill routing hint no longer runs.

### Features

* **aidd-context:** add cook skill for recipe how-to sheets ([#281](https://github.com/ai-driven-dev/framework/issues/281)) ([da350b4](https://github.com/ai-driven-dev/framework/commit/da350b4f020cbeb33ae3ffd20668f92e7d9d5535))
* **aidd-context:** per-artifact context generators (skill, rule, agent, command, hook) ([#264](https://github.com/ai-driven-dev/framework/issues/264)) ([647fe5a](https://github.com/ai-driven-dev/framework/commit/647fe5afed81c27e9201bd3f0ae119f422e75fb6))
* **framework:** remove evals system end-to-end ([#261](https://github.com/ai-driven-dev/framework/issues/261)) ([9a3c1b8](https://github.com/ai-driven-dev/framework/commit/9a3c1b8237359842f3200683732bc73b825582f6))


### Miscellaneous

* **framework:** rename repository URLs aidd-framework to framework ([#266](https://github.com/ai-driven-dev/framework/issues/266)) ([7cfc0a3](https://github.com/ai-driven-dev/framework/commit/7cfc0a3cf5fcd8eb068000744f2854d19624546f))


### Documentation

* **aidd-context:** refresh plugin README for the reworked skills ([#285](https://github.com/ai-driven-dev/framework/issues/285)) ([fdd7bc0](https://github.com/ai-driven-dev/framework/commit/fdd7bc0c8a21f8af8c4ac7189ef29079ea83c2d8))


### Refactoring

* **aidd-context:** conform 09-mermaid to the skill contract ([#286](https://github.com/ai-driven-dev/framework/issues/286)) ([4d8e942](https://github.com/ai-driven-dev/framework/commit/4d8e942367966ab5cb93938cfc6c8b2b089872b8))
* **aidd-context:** rebuild 00-onboard as a plain-language guide ([#284](https://github.com/ai-driven-dev/framework/issues/284)) ([5d7351a](https://github.com/ai-driven-dev/framework/commit/5d7351adb2b1e9e4b7c91a09dd265b72a0f720d1))
* **aidd-context:** rebuild 11-discovery as 11-explore ([#287](https://github.com/ai-driven-dev/framework/issues/287)) ([c16a397](https://github.com/ai-driven-dev/framework/commit/c16a39717ca9448ec41ce4bee5440ec36c61d2f5))
* **aidd-context:** rework 10-learn around scoring and explicit confirm ([#282](https://github.com/ai-driven-dev/framework/issues/282)) ([89935c0](https://github.com/ai-driven-dev/framework/commit/89935c032b5a64768c99b603efe4eabe5a3435ce))
* **aidd-context:** rework project-memory skill with capability model ([#279](https://github.com/ai-driven-dev/framework/issues/279)) ([a0e8da7](https://github.com/ai-driven-dev/framework/commit/a0e8da7fdaea4539da098e3a946b2a5b89f8473f))

## [1.1.2](https://github.com/ai-driven-dev/aidd-framework/compare/aidd-context-v1.1.1...aidd-context-v1.1.2) (2026-06-04)


### Documentation

* **framework:** sync aidd_docs with current skill catalog for OSS release ([#187](https://github.com/ai-driven-dev/aidd-framework/issues/187)) ([bebcac3](https://github.com/ai-driven-dev/aidd-framework/commit/bebcac35b88691c122ac46eef44035cd4dee012c))

## [1.1.1](https://github.com/ai-driven-dev/aidd-framework/compare/aidd-context-v1.1.0...aidd-context-v1.1.1) (2026-06-03)


### Bug Fixes

* **aidd-context:** lift project-init tool selection into a flow-entry gate ([#165](https://github.com/ai-driven-dev/aidd-framework/issues/165)) ([6fe2d07](https://github.com/ai-driven-dev/aidd-framework/commit/6fe2d07b7d55adda38a6a4c7a42a84eda7bde762))
* **framework:** make all 31 skill names spec-compliant (kebab, folder-matched, no colons) ([#172](https://github.com/ai-driven-dev/aidd-framework/issues/172)) ([a47505f](https://github.com/ai-driven-dev/aidd-framework/commit/a47505f5d63e939db0bf28629adbafec888e28e6))


### Miscellaneous

* **framework:** prepare repository for open-source launch ([35b20ae](https://github.com/ai-driven-dev/aidd-framework/commit/35b20ae5c5b4000d6f2773790b6abd8b7600a97d))

## [1.1.0](https://github.com/ai-driven-dev/aidd-framework/compare/aidd-context-v1.0.1...aidd-context-v1.1.0) (2026-05-29)


### Features

* **aidd-context:** multitool discovery - detect/propose/confirm gate + per-tool scan ([#162](https://github.com/ai-driven-dev/aidd-framework/issues/162)) ([43d18f0](https://github.com/ai-driven-dev/aidd-framework/commit/43d18f04e1acb01e21aa6b7ce953ffb348f3dfe9))
* **aidd-context:** re-scope 00-onboard to AIDD-wide project onboarding hub ([#153](https://github.com/ai-driven-dev/aidd-framework/issues/153)) ([935e37c](https://github.com/ai-driven-dev/aidd-framework/commit/935e37c3415fd30f5a5b46e138486194ff5a93bb))


### Refactoring

* **aidd-context:** unify 03-context-generate on Model Y tool-resolution ([#155](https://github.com/ai-driven-dev/aidd-framework/issues/155)) ([09e3c56](https://github.com/ai-driven-dev/aidd-framework/commit/09e3c564a3c1c12e9915f85dff7902a613919a98))

## [1.0.1](https://github.com/ai-driven-dev/aidd-framework/compare/aidd-context-v1.0.0...aidd-context-v1.0.1) (2026-05-22)


### Documentation

* **aidd-context:** document seven artifacts and tool-agnostic wording ([7f57ec9](https://github.com/ai-driven-dev/aidd-framework/commit/7f57ec97e6fa515b07d817d9f692ffdecc1c0a56))
* **aidd-context:** document seven artifacts and tool-agnostic wording ([5594ec8](https://github.com/ai-driven-dev/aidd-framework/commit/5594ec8a590caed0ca1d96e945cdee7460216c5f))

## [1.0.0](https://github.com/ai-driven-dev/aidd-framework/compare/aidd-context-v1.0.0...aidd-context-v1.0.0) (2026-05-19)


### Features

* **aidd-context:** add 00-onboard skill (state-aware guided loop) ([4f3d0fa](https://github.com/ai-driven-dev/aidd-framework/commit/4f3d0fa19f1104cdfd2f9f8442965182f403f181))
* **aidd-context:** add 01-bootstrap skill for SaaS architecture imagination ([4643594](https://github.com/ai-driven-dev/aidd-framework/commit/4643594163686a92bc02211770a7906e3d07c99f))
* **aidd-context:** extend 06-discovery with rule, hook, and memory finders ([3ad5661](https://github.com/ai-driven-dev/aidd-framework/commit/3ad56614eabdb2313b3e4951c7daa724b7a816cb))
* **aidd-context:** extend context-generate with plugins, commands, hooks, marketplaces; add async-dev router ([d409bab](https://github.com/ai-driven-dev/aidd-framework/commit/d409babb029aca89355c4d7bc9d21d007ff012a2))
* **aidd-context:** implement interactive brainstorming skill with structured actions for clarifying feature requests ([edba00c](https://github.com/ai-driven-dev/aidd-framework/commit/edba00c65f4323bfbf046ad24805841a263dd424))
* **aidd-context:** migrate commands to numbered actions ([324357a](https://github.com/ai-driven-dev/aidd-framework/commit/324357a8acef153b929fe6d1c85dff262bb041f8))
* **aidd-dev:** add 02-implement skill, renumber downstream skills ([16fa5d6](https://github.com/ai-driven-dev/aidd-framework/commit/16fa5d61cac55f5e8223cb55ce9e213dfcb7fdb6))
* **aidd-dev:** scan rules and project files modifications in plan template ([0509421](https://github.com/ai-driven-dev/aidd-framework/commit/05094211fc6f79cd033c08a3409d3b494e3fd8ce))
* async-dev router + context-generate determinism tightening ([#128](https://github.com/ai-driven-dev/aidd-framework/issues/128)) ([213a82e](https://github.com/ai-driven-dev/aidd-framework/commit/213a82efbfc85aa4bed5de33b1079fba29ec4fac))
* **framework:** delete legacy commands/ directory ([dac60bb](https://github.com/ai-driven-dev/aidd-framework/commit/dac60bbb7c953abadf19f0cb239987c81c006376))
* **framework:** migrate 5 pre-refactored skills into plugins ([da2987c](https://github.com/ai-driven-dev/aidd-framework/commit/da2987c7c281d3b087e6c09f5079decf7e066bd2))
* **framework:** refactor to marketplace plugin architecture and skills ([27128a9](https://github.com/ai-driven-dev/aidd-framework/commit/27128a96314904b7b57b0bc419e4d29b7a7edaf0))
* **framework:** relocate templates and conventions into skill assets ([6920182](https://github.com/ai-driven-dev/aidd-framework/commit/692018202f84cd6f5d885f5737f305f77f79ac5f))
* **framework:** scaffold 4-plugin marketplace catalog ([7be5466](https://github.com/ai-driven-dev/aidd-framework/commit/7be5466ae78f432a5477a6f35d23cbff56b7f2df))
* **framework:** split MCP and SessionStart hook into plugins ([527f9b8](https://github.com/ai-driven-dev/aidd-framework/commit/527f9b8c13ea1c7e45b277218569e6881559cadc))
* **framework:** update build script for plugin layout and regenerate catalogs ([ea18188](https://github.com/ai-driven-dev/aidd-framework/commit/ea1818850a6c9d8b39de2aa5bae2b6ecf6741ddd))


### Bug Fixes

* **aidd-context:** correct hooks.json format for Claude Code and Copilot ([f66ca72](https://github.com/ai-driven-dev/aidd-framework/commit/f66ca7247ea7b135b6792781ff978055b747392b))
* **aidd-context:** rename skill frontmatter name from generate-skill to context-generate ([805cf6f](https://github.com/ai-driven-dev/aidd-framework/commit/805cf6f8b8897ce2283679d991041345d2192f12))
* **aidd-context:** repair @-paths, generalize mermaid reference, delegate frontmatter to references ([1ff4a04](https://github.com/ai-driven-dev/aidd-framework/commit/1ff4a04c0f1fedbfbcc7db6a362c08f787e34815))
* **aidd-context:** replace placeholder with generic path pattern in copilot rule example ([e22b358](https://github.com/ai-driven-dev/aidd-framework/commit/e22b358c39a30ad6a0b38246b469bee41f2573cf))
* **framework:** correct slash command naming in docs ([adad60a](https://github.com/ai-driven-dev/aidd-framework/commit/adad60aacaa120f3abf55100625bed7a3a87a50a))
* **framework:** namespace frontmatter for relocated skills ([ea220a1](https://github.com/ai-driven-dev/aidd-framework/commit/ea220a19667da43cbe88c0dca87913b1d1c381cb))
* **framework:** repair broken @-paths, stale skill ref, and Ressources typo across plugins ([558bb34](https://github.com/ai-driven-dev/aidd-framework/commit/558bb347a6358240556e6c27d0ec09ff4b443bc0))
* **framework:** repair internal broken markdown links ([8ae9dc1](https://github.com/ai-driven-dev/aidd-framework/commit/8ae9dc1ae729ab65c512661a9e0ec6fb8dc618ed))


### Miscellaneous

* **aidd-context:** refresh stale async-dev refs in project-init template and routing evals ([13a424c](https://github.com/ai-driven-dev/aidd-framework/commit/13a424cbad77b1afde7f8867e867ad1e2068f443))
* **ci:** SHA-pin every external action and add CodeQL workflow ([66d5fcf](https://github.com/ai-driven-dev/aidd-framework/commit/66d5fcf99776df2885a84b2ef70943ff63099748))
* **framework:** adopt release-please monorepo with per-plugin versioning ([9706606](https://github.com/ai-driven-dev/aidd-framework/commit/9706606207f1474033fb9b73ce089636362616c9))
* **framework:** bulk alignment — evals everywhere, em-dash purge, audit template, stale refs fixed ([0dfd79d](https://github.com/ai-driven-dev/aidd-framework/commit/0dfd79dac5ce7f15194b4aa9b58b5dd61fdf14b6))
* **framework:** bump aidd-pm to 1.0.0 and apply audit fixes ([97573bc](https://github.com/ai-driven-dev/aidd-framework/commit/97573bcf1b7624f6cf1acaa62791b9cdbe1b237b))
* **framework:** bump marketplace to 4.0.0 and refresh aidd-dev SDLC docs ([073a4a6](https://github.com/ai-driven-dev/aidd-framework/commit/073a4a617f08841d950ae0d5ebd3b45fdcbb0f93))
* **framework:** merge feat/plugin-content-tool-agnostic ([11cce19](https://github.com/ai-driven-dev/aidd-framework/commit/11cce1963826a1ed3e28837b9ccee8ed11fe2229))
* **framework:** merge origin/feat/plugin-architecture ([0082b4c](https://github.com/ai-driven-dev/aidd-framework/commit/0082b4cc7916fca6e3060362a0ce762c155a0e19))
* **framework:** regenerate plugin catalogs after aidd-context audit ([7b5907a](https://github.com/ai-driven-dev/aidd-framework/commit/7b5907ac00bc661b7ce0bd66f335d6980badfa31))
* **framework:** regenerate plugin catalogs after audit sweep ([448b111](https://github.com/ai-driven-dev/aidd-framework/commit/448b111662335197c9e4e415db391fc4e8d5c79f))
* **framework:** release as 4.0.0 ([5b0fc9d](https://github.com/ai-driven-dev/aidd-framework/commit/5b0fc9d9116e37abe7ef5dbb5d06438f607475e8))
* **framework:** remove PostToolUse hook from hooks configuration ([0b1eb66](https://github.com/ai-driven-dev/aidd-framework/commit/0b1eb664adf74d3d552c23e5da69def8fc9dbbb8))
* **framework:** roll back root version to 3.9.1 for release-please cut ([a2535e7](https://github.com/ai-driven-dev/aidd-framework/commit/a2535e7478941d09aac9e33baaffc13f1345fdec))
* **framework:** self-host summarize-markdown.mjs for per-plugin CATALOG ([ee62862](https://github.com/ai-driven-dev/aidd-framework/commit/ee6286237d3b1b97ebaf67aa68f8152015d61e90))
* **framework:** trigger ci recheck after history rewrite ([391760e](https://github.com/ai-driven-dev/aidd-framework/commit/391760e19eb69fe80e098c3aefc3c527cda2169a))
* **framework:** wave 1 audit fixes (schemas, gitignore, dependabot, links) ([4bcb670](https://github.com/ai-driven-dev/aidd-framework/commit/4bcb67069cd7af57f2a73fb55e19d89a583e2e7d))
* refresh stale references to deleted async-dev skills + three-artifact context-generate ([4697d19](https://github.com/ai-driven-dev/aidd-framework/commit/4697d198e9f45a1c983da362d9c08f6162f1dd9b))


### Documentation

* **aidd-context:** fix [1.3] skill name to match SKILL.md frontmatter (generate-skill) ([9d4192b](https://github.com/ai-driven-dev/aidd-framework/commit/9d4192b682d9fc0c786fef2b10d7062db95dbc2b))
* **aidd-context:** refresh descriptions to cover all seven generated artifacts ([8cbb5a2](https://github.com/ai-driven-dev/aidd-framework/commit/8cbb5a2d6d5b5e5f51aa125cf2066f1322b987fd))
* **aidd-context:** refresh descriptions to cover the seven generated artifacts ([b1bef44](https://github.com/ai-driven-dev/aidd-framework/commit/b1bef44b87d6e02d071b75ce513dfbf0f881a547))
* **framework:** add per-plugin CATALOG.md (auto-generated) ([d613282](https://github.com/ai-driven-dev/aidd-framework/commit/d61328242639bb77909055019629b1da3891bffc))
* **framework:** rewrite for plugin marketplace model ([9529d4c](https://github.com/ai-driven-dev/aidd-framework/commit/9529d4cbc8fef430354300e2bfcd8bff526c67a2))
* **framework:** update feature request template and contributing guidelines ([1592df3](https://github.com/ai-driven-dev/aidd-framework/commit/1592df36e5c3ebad2943ca624a6c07c5da1d5d00))
* phase 1 critical audit fixes (skill invocations, catalog, templates) ([5b5342b](https://github.com/ai-driven-dev/aidd-framework/commit/5b5342b890ae0be4eb8302fd36e5a4d8882b9cbb))
* phase 2 high-severity audit fixes (security, lefthook, accuracy) ([95f29c3](https://github.com/ai-driven-dev/aidd-framework/commit/95f29c33c6a523166eaf09e0293000ee356a27dd))
* phase 3 medium/low audit fixes (OSS scaffolding, UX, accuracy) ([5e43650](https://github.com/ai-driven-dev/aidd-framework/commit/5e436502d7632b377f73129cfb73d312c3eea9ce))
* propagate per-skill README pattern across all plugins ([4427e3e](https://github.com/ai-driven-dev/aidd-framework/commit/4427e3ee7c096d03f7d7b30d418f3484e9d0541a))


### Refactoring

* **aidd-context:** align audit fixes across 04-mermaid, 01-bootstrap, 02-project-init, 03-context-generate, 05-learn ([8f69261](https://github.com/ai-driven-dev/aidd-framework/commit/8f692619beb1e90b3154134d4cb0c7cc795036db))
* **aidd-context:** cross-tool prompts, .gitkeep enforcement, plugin-based README, CONTRIBUTING ([04e74c6](https://github.com/ai-driven-dev/aidd-framework/commit/04e74c605bbd574fd87a5b58ebab1d366b043b34))
* **aidd-context:** merge 09-generate-skill into 03-context-generate with skills/ subfolder ([e9aa546](https://github.com/ai-driven-dev/aidd-framework/commit/e9aa546051620f7300c8a751e0b098a25e566217))
* **aidd-context:** remove architecture-generate skill and renumber project-init to 02 ([1e80beb](https://github.com/ai-driven-dev/aidd-framework/commit/1e80bebfbbee2dfb0f3314cba46a0f8155bcc7f1))
* **aidd-context:** restructure project init ([da90ed8](https://github.com/ai-driven-dev/aidd-framework/commit/da90ed8ac6c53aff7d1fae6d49477f4b1089a029))
* **aidd-dev:** rewrite SDLC as pure orchestrator with role-based agents ([dbc6edd](https://github.com/ai-driven-dev/aidd-framework/commit/dbc6edd360256154a14a82fb206b301b77684822))
* **framework:** align sdlc orchestrator and sub-skills around alex baseline ([92535cd](https://github.com/ai-driven-dev/aidd-framework/commit/92535cdf285effeee4cba9027dd7fd6a88c8c737))
* **framework:** canonical action shape, model-A rules, plugin audit sweep ([29ef579](https://github.com/ai-driven-dev/aidd-framework/commit/29ef579a683302c28f23de383acc1912ebcfe01e))
* **framework:** extract meta-cognition skills into dedicated plugin ([2bf0b6e](https://github.com/ai-driven-dev/aidd-framework/commit/2bf0b6e5e8cb2d300808332cbe68af626d72009f))
* **framework:** make content tool-agnostic and self-contained ([84165a9](https://github.com/ai-driven-dev/aidd-framework/commit/84165a917c9c36b6bca10599e9f4699908bd79ba))
* **framework:** move ide-mapping rules to aidd-context plugin ([791ac84](https://github.com/ai-driven-dev/aidd-framework/commit/791ac849e94e53bff674e3b6b295b1e351337b3f))
* **framework:** remove embedded skill content for distribution-mode migration ([ee43a32](https://github.com/ai-driven-dev/aidd-framework/commit/ee43a323505791ffb7d41395539c7bc665e8a6c5))
* **framework:** rename skill folders from [X.X] to NN-name format ([c8968bc](https://github.com/ai-driven-dev/aidd-framework/commit/c8968bc79dd7f24976392a6bce0c7f30c35b2ede))
* **framework:** unify plan/status/tracking into living plan template ([180c504](https://github.com/ai-driven-dev/aidd-framework/commit/180c5047750f5aaf6093c425cec9ce6657ca3ad9))
