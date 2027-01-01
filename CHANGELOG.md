# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [6.5.0](https://github.com/fonoster/qcobro/compare/v6.4.2...v6.5.0) (2027-01-01)

### Features

- **apiserver:** send SMS with a restricted Twilio API key ([#317](https://github.com/fonoster/qcobro/issues/317)) ([3fdd10e](https://github.com/fonoster/qcobro/commit/3fdd10ecf48a592289f7afd8df925ea75c1f3477))

## [6.4.2](https://github.com/fonoster/qcobro/compare/v6.4.1...v6.4.2) (2027-01-01)

### Bug Fixes

- **site:** load the booking calendar sooner and say it is loading ([#314](https://github.com/fonoster/qcobro/issues/314)) ([c3ac3fc](https://github.com/fonoster/qcobro/commit/c3ac3fc54c52a25b181de84305588de7e7d0a635))
- **voice:** keep the API running when someone hangs up before the message starts ([#315](https://github.com/fonoster/qcobro/issues/315)) ([8a1cec4](https://github.com/fonoster/qcobro/commit/8a1cec41cb5fcb00231178424c3f56f616d1b58b)), closes [fonoster/fonoster#1498](https://github.com/fonoster/fonoster/issues/1498)

### Features

- **site:** let pilot leads book a meeting after the form ([#312](https://github.com/fonoster/qcobro/issues/312)) ([1eb9fac](https://github.com/fonoster/qcobro/commit/1eb9fac7856a5004e73ab9e5027f00783c9482ed))
- **site:** measure campaign traffic and leads with Google Analytics ([#313](https://github.com/fonoster/qcobro/issues/313)) ([a096715](https://github.com/fonoster/qcobro/commit/a0967155fd0d9e0ddb663a18684b0662a687e4b9))

## [6.4.1](https://github.com/fonoster/qcobro/compare/v6.4.0...v6.4.1) (2026-12-19)

### Bug Fixes

- **webapp:** show the whole contact view and open it from its row ([#309](https://github.com/fonoster/qcobro/issues/309)) ([65d0537](https://github.com/fonoster/qcobro/commit/65d0537b1a4e7e7a2a321163f53ddd59a5160b32))

# [6.4.0](https://github.com/fonoster/qcobro/compare/v6.3.0...v6.4.0) (2026-12-19)

### Features

- **apiserver:** add an ops metrics endpoint and a menu bar widget ([#308](https://github.com/fonoster/qcobro/issues/308)) ([768b083](https://github.com/fonoster/qcobro/commit/768b0837fd0f9acc7209e0a5f7a7c4947b1dc900))

# [6.3.0](https://github.com/fonoster/qcobro/compare/v6.2.1...v6.3.0) (2026-12-19)

### Features

- **site:** redesign the marketing site around the voice bubble ([#306](https://github.com/fonoster/qcobro/issues/306)) ([cbb9495](https://github.com/fonoster/qcobro/commit/cbb949587d3040ebb3b4e432e0ebe23421acb57f))
- **webapp:** redesign detail views, Integraciones and sign-in ([#307](https://github.com/fonoster/qcobro/issues/307)) ([3066dd7](https://github.com/fonoster/qcobro/commit/3066dd7f5a80e1e170a376b4459c5dfd00c0c70d))

## [6.2.1](https://github.com/fonoster/qcobro/compare/v6.2.0...v6.2.1) (2026-12-19)

**Note:** Version bump only for package qcobro

# [6.2.0](https://github.com/fonoster/qcobro/compare/v6.1.0...v6.2.0) (2026-12-18)

### Features

- **webapp:** add a quick link per channel to Agentes IA ([#304](https://github.com/fonoster/qcobro/issues/304)) ([569291a](https://github.com/fonoster/qcobro/commit/569291a1eab7c6bbdffa39cf0de8adf13d63d63e))

# [6.1.0](https://github.com/fonoster/qcobro/compare/v6.0.0...v6.1.0) (2026-12-18)

### Features

- **webapp:** refresh the console text, icons and Panel ([#303](https://github.com/fonoster/qcobro/issues/303)) ([aa99b58](https://github.com/fonoster/qcobro/commit/aa99b58f614a2371dba5446bf9fc135a0161a22f))

# [6.0.0](https://github.com/fonoster/qcobro/compare/v5.0.0...v6.0.0) (2026-12-18)

### Bug Fixes

- **voice:** treat calls Fonoster refuses for its account as a system error ([#301](https://github.com/fonoster/qcobro/issues/301)) ([651ad63](https://github.com/fonoster/qcobro/commit/651ad63977da031b520cb565ecef0a5cedc13d3d)), closes [#300](https://github.com/fonoster/qcobro/issues/300)

- feat(portfolios)!: remove syncAccounts and the exits flow; count only real updates; scope gestión creation to the workspace (#302) ([1d448c8](https://github.com/fonoster/qcobro/commit/1d448c837fa57089679ac3501a6c0599182404ab)), closes [#302](https://github.com/fonoster/qcobro/issues/302)

### BREAKING CHANGES

- portfolios.syncAccounts, portfolios.listExits and portfolios.classifyExits
  are removed, with client.portfolios.syncAccounts/listExits/classifyExits, the CLI commands
  portfolios:list-exits and portfolios:classify-exits, the portfolios:sync flags --mode and
  --exits, and the MCP tools portfolios_sync_accounts, portfolios_list_exits and
  portfolios_classify_exits. Use portfolios.sync (client.portfolios.sync, available in
  @qcobro/sdk 5.x): one entry per account with its status; send a leaving status to classify
  or correct an exit, and read exits with listAccounts and a status.

Signed-off-by: Pedro Sanders <psanders@fonoster.com>

- fix(campaigns): scope a gestión's campaign, agent template and promise to the workspace

campaigns.contactLog.create now answers NOT_FOUND when campaignId, agentTemplateId or
paymentPromiseId is given and belongs to another workspace, as it does for the account.

Signed-off-by: Pedro Sanders <psanders@fonoster.com>

- feat(webapp): show unchanged accounts in the CSV import review and result

The review line now ends with "· N sin cambios", and the result step shows a "Sin cambios"
count beside "Actualizadas", so an import of identical rows no longer looks like it did nothing.
The design, the story and the e2e assertion follow.

Signed-off-by: Pedro Sanders <psanders@fonoster.com>

- fix(apiserver): print the day of the month in log timestamps

Upgrade @fonoster/logger from 0.22.0 to 0.70.0. 0.22.0 formatted timestamps with "dd", the day
of the week, so a log line on Dec 18 read 12-05; upstream fixed it in 0.30.0. getLogger and the
LOGS\_\* variables are unchanged, and the text format stays the same.

Signed-off-by: Pedro Sanders <psanders@fonoster.com>

# [5.0.0](https://github.com/fonoster/qcobro/compare/v4.9.0...v5.0.0) (2026-12-18)

- feat(recovery)!: count only the payments clients send in Recuperado, and show the collection rate per portfolio (#298) ([2ec4afd](https://github.com/fonoster/qcobro/commit/2ec4afdc3994b05acba73021274fd73b0f6bcd12)), closes [#298](https://github.com/fonoster/qcobro/issues/298) [#279](https://github.com/fonoster/qcobro/issues/279) [#281](https://github.com/fonoster/qcobro/issues/281)

### BREAKING CHANGES

- recovery.list no longer takes kind and returns payments (paymentId, date, amount,
  source, counted) instead of estimates. SyncResult and ClassifyExitsResult drop recoveries,
  ExitListItem drops amountIfRecovered, and @qcobro/sdk no longer exports RecoveryKind. The CLI's
  recovery:list drops --kind. To migrate: send recentPayments in portfolios.sync, stop sending kind,
  and read the new list item fields.

Signed-off-by: Pedro Sanders <psanders@fonoster.com>

# [4.9.0](https://github.com/fonoster/qcobro/compare/v4.8.0...v4.9.0) (2026-12-18)

### Features

- **portfolios:** sync payments and review CSV imports; send portfolios.sync from the SDK, CLI and MCP ([#295](https://github.com/fonoster/qcobro/issues/295)) ([20ef09c](https://github.com/fonoster/qcobro/commit/20ef09cde3cb5ba4bc8481d9e98d27622eeb0a34)), closes [#290](https://github.com/fonoster/qcobro/issues/290) [#278](https://github.com/fonoster/qcobro/issues/278) [#291](https://github.com/fonoster/qcobro/issues/291)

# [4.8.0](https://github.com/fonoster/qcobro/compare/v4.7.0...v4.8.0) (2026-12-18)

### Features

- **portfolios:** sync a portfolio with one status per account ([#294](https://github.com/fonoster/qcobro/issues/294)) ([54a649d](https://github.com/fonoster/qcobro/commit/54a649dff7e027783f095959efc46fff5524a23f))

# [4.7.0](https://github.com/fonoster/qcobro/compare/v4.6.1...v4.7.0) (2026-12-18)

### Features

- **api:** store an account's loan numbers as unknown, read as 0 ([#293](https://github.com/fonoster/qcobro/issues/293)) ([c1f7d8b](https://github.com/fonoster/qcobro/commit/c1f7d8b21c1bfae5afa179d26646bdb63ba549e3))

## [4.6.1](https://github.com/fonoster/qcobro/compare/v4.6.0...v4.6.1) (2026-12-18)

### Bug Fixes

- **ci:** run the API server's database tests in CI ([#292](https://github.com/fonoster/qcobro/issues/292)) ([4bd4f17](https://github.com/fonoster/qcobro/commit/4bd4f1707de05538c6985e68c7744f5eeee1e7b1))

# [4.6.0](https://github.com/fonoster/qcobro/compare/v4.5.0...v4.6.0) (2026-12-18)

### Features

- **console:** show the pending balance and its accounts in one Panel card ([#283](https://github.com/fonoster/qcobro/issues/283)) ([36b75bd](https://github.com/fonoster/qcobro/commit/36b75bd32600f0234b080d6d408badf68fcb2f61))

# [4.5.0](https://github.com/fonoster/qcobro/compare/v4.4.1...v4.5.0) (2026-12-18)

### Features

- **portfolios:** track the principal each account still owes ([#282](https://github.com/fonoster/qcobro/issues/282)) ([3714ec5](https://github.com/fonoster/qcobro/commit/3714ec55e04e4ad1bda80d622587df17aa01789c)), closes [#277](https://github.com/fonoster/qcobro/issues/277)

## [4.4.1](https://github.com/fonoster/qcobro/compare/v4.4.0...v4.4.1) (2026-12-15)

### Bug Fixes

- **outreach:** don't contact an account that left its portfolio ([#276](https://github.com/fonoster/qcobro/issues/276)) ([6c489a8](https://github.com/fonoster/qcobro/commit/6c489a88509e79b620f0e2560fb6c9fab68d43e1))

# [4.4.0](https://github.com/fonoster/qcobro/compare/v4.3.1...v4.4.0) (2026-12-15)

### Features

- **console:** find, edit or remove one account in a portfolio ([#275](https://github.com/fonoster/qcobro/issues/275)) ([06632f3](https://github.com/fonoster/qcobro/commit/06632f347d0dea0d0e388fee11c4e16ee2c83b77))

## [4.3.1](https://github.com/fonoster/qcobro/compare/v4.3.0...v4.3.1) (2026-12-15)

### Bug Fixes

- **voice:** log in to Fonoster again when call record lookups lose their session ([#272](https://github.com/fonoster/qcobro/issues/272)) ([a242df9](https://github.com/fonoster/qcobro/commit/a242df9d05a1fd586acb2ad93742cac83e7e3408))
- **voice:** speak pre-recorded calls in the template's voice ([#273](https://github.com/fonoster/qcobro/issues/273)) ([22e350a](https://github.com/fonoster/qcobro/commit/22e350a6d7f3db74ba14c0acd468471632f07d25))

# [4.3.0](https://github.com/fonoster/qcobro/compare/v4.2.1...v4.3.0) (2026-12-11)

### Features

- **voice:** hang up Voz IA calls on a detected machine ([#269](https://github.com/fonoster/qcobro/issues/269)) ([d56d883](https://github.com/fonoster/qcobro/commit/d56d88320ceae9e298be13db0aad456a5c2cd6b3))

## [4.2.1](https://github.com/fonoster/qcobro/compare/v4.2.0...v4.2.1) (2026-12-01)

### Bug Fixes

- **api:** accept portfolio syncs up to 10 MB of JSON ([#268](https://github.com/fonoster/qcobro/issues/268)) ([7721d8b](https://github.com/fonoster/qcobro/commit/7721d8bd6a032aabcb204b963fdbebda70e172aa)), closes [#267](https://github.com/fonoster/qcobro/issues/267)

# [4.2.0](https://github.com/fonoster/qcobro/compare/v4.1.6...v4.2.0) (2026-11-20)

### Features

- **console:** rebuild the console on Fonoster's design system ([#251](https://github.com/fonoster/qcobro/issues/251)) ([f66a81c](https://github.com/fonoster/qcobro/commit/f66a81c601072f40c252781cf5a31c7581d58426)), closes [#011900](https://github.com/fonoster/qcobro/issues/011900) [#39E19](https://github.com/fonoster/qcobro/issues/39E19) [#247](https://github.com/fonoster/qcobro/issues/247) [#248](https://github.com/fonoster/qcobro/issues/248) [#249](https://github.com/fonoster/qcobro/issues/249) [#250](https://github.com/fonoster/qcobro/issues/250) [#247](https://github.com/fonoster/qcobro/issues/247) [#249](https://github.com/fonoster/qcobro/issues/249) [#247](https://github.com/fonoster/qcobro/issues/247) [#247](https://github.com/fonoster/qcobro/issues/247) [#248](https://github.com/fonoster/qcobro/issues/248) [#249](https://github.com/fonoster/qcobro/issues/249) [#250](https://github.com/fonoster/qcobro/issues/250) [#247](https://github.com/fonoster/qcobro/issues/247) [#247](https://github.com/fonoster/qcobro/issues/247) [#247](https://github.com/fonoster/qcobro/issues/247)

## [4.1.6](https://github.com/fonoster/qcobro/compare/v4.1.5...v4.1.6) (2026-11-19)

### Bug Fixes

- **voice:** keep a Voz IA gestión's path, delivery and transcript when its webhooks race ([#246](https://github.com/fonoster/qcobro/issues/246)) ([d7d7f99](https://github.com/fonoster/qcobro/commit/d7d7f992d0fae4c84878493d694443ee096c53ad)), closes [#245](https://github.com/fonoster/qcobro/issues/245)

## [4.1.5](https://github.com/fonoster/qcobro/compare/v4.1.4...v4.1.5) (2026-11-19)

### Bug Fixes

- **docs:** close the recovery context field outside its list so the docs deploy ([#239](https://github.com/fonoster/qcobro/issues/239)) ([f1434aa](https://github.com/fonoster/qcobro/commit/f1434aa5bcf41c79fba35092c447dc70bbf019d3))
- **docs:** republish the pages two failed deployments left stale ([#240](https://github.com/fonoster/qcobro/issues/240)) ([4de4e11](https://github.com/fonoster/qcobro/commit/4de4e117f2bdc419c467591e3a49b1214c444b68)), closes [#218](https://github.com/fonoster/qcobro/issues/218) [#233](https://github.com/fonoster/qcobro/issues/233)

### Features

- **devcontainer:** develop QCobro in a dev container against the Fonoster fake ([#242](https://github.com/fonoster/qcobro/issues/242)) ([a2eb88b](https://github.com/fonoster/qcobro/commit/a2eb88be0b7d180f6a773ae83a66cb3897a71dd4)), closes [#235](https://github.com/fonoster/qcobro/issues/235)
- **fonoster-fake:** run QCobro's Fonoster integration against a local fake ([#241](https://github.com/fonoster/qcobro/issues/241)) ([ee6d81c](https://github.com/fonoster/qcobro/commit/ee6d81cd8ac8070c0fc7dc38bcac53a17abe7ce6)), closes [#234](https://github.com/fonoster/qcobro/issues/234)

## [4.1.4](https://github.com/fonoster/qcobro/compare/v4.1.3...v4.1.4) (2026-11-19)

**Note:** Version bump only for package qcobro

## [4.1.3](https://github.com/fonoster/qcobro/compare/v4.1.2...v4.1.3) (2026-11-18)

### Bug Fixes

- **release:** publish the npm packages with trusted publishing ([#231](https://github.com/fonoster/qcobro/issues/231)) ([72c0ccb](https://github.com/fonoster/qcobro/commit/72c0ccb2eaa3584feabb324e23c2c9a2737ab11e))

## [4.1.2](https://github.com/fonoster/qcobro/compare/v4.1.1...v4.1.2) (2026-11-18)

### Bug Fixes

- **voice:** default Voz IA to a catalog model and drop the dead recording name ([#230](https://github.com/fonoster/qcobro/issues/230)) ([1b56a2f](https://github.com/fonoster/qcobro/commit/1b56a2f8654dfa93d1ed7ed3aab29941b4e16c54))

## [4.1.1](https://github.com/fonoster/qcobro/compare/v4.1.0...v4.1.1) (2026-11-18)

### Bug Fixes

- **console:** show the channel in the Promesas Canal column ([#227](https://github.com/fonoster/qcobro/issues/227)) ([616fc2b](https://github.com/fonoster/qcobro/commit/616fc2bf27c9977d0d4a80e9af5a82ffb630c1d7))

# [4.1.0](https://github.com/fonoster/qcobro/compare/v4.0.0...v4.1.0) (2026-11-18)

### Features

- **voice:** run pre-recorded calls as Fonoster 0.63 sessions ([#226](https://github.com/fonoster/qcobro/issues/226)) ([5183814](https://github.com/fonoster/qcobro/commit/5183814d7df91d3bd5cc00b278968ac818a13de3)), closes [#205](https://github.com/fonoster/qcobro/issues/205)

# [4.0.0](https://github.com/fonoster/qcobro/compare/v3.2.0...v4.0.0) (2026-11-18)

- feat(api)!: drop the undated recovered counter and manual promise MET (#225) ([237e67e](https://github.com/fonoster/qcobro/commit/237e67e0013986d4630b50fda82cab0fe0f99c6c)), closes [#225](https://github.com/fonoster/qcobro/issues/225) [#211](https://github.com/fonoster/qcobro/issues/211)

### BREAKING CHANGES

- Portfolio.recoveredAmount is removed from portfolios.list/portfolios.get
  (and so from client.portfolios.list/get, qcobro portfolios:get and the
  portfolios_list/portfolios_get MCP tools). Read recovery.summary({ from, to, portfolioId })
  instead. History starts at zero; there is no backfill. campaigns.paymentPromise.resolve now
  accepts only status "CANCELLED"; a promise becomes MET only when a sync closes the account's
  episode as CURED or PAID_OFF. Callers that sent MET now get a validation error.

# [3.2.0](https://github.com/fonoster/qcobro/compare/v3.1.1...v3.2.0) (2026-11-18)

### Features

- **console:** show a portfolio's recoveries and import with recovery detection by default ([#220](https://github.com/fonoster/qcobro/issues/220)) ([16e8bf0](https://github.com/fonoster/qcobro/commit/16e8bf0691874c6e33c8a8ce31707b2aa48fd570)), closes [#210](https://github.com/fonoster/qcobro/issues/210)

## [3.1.1](https://github.com/fonoster/qcobro/compare/v3.1.0...v3.1.1) (2026-11-18)

**Note:** Version bump only for package qcobro

# [3.1.0](https://github.com/fonoster/qcobro/compare/v3.0.0...v3.1.0) (2026-11-18)

### Bug Fixes

- **api:** signal a resolved payment promise after its transaction commits ([#222](https://github.com/fonoster/qcobro/issues/222)) ([59e4e76](https://github.com/fonoster/qcobro/commit/59e4e7601d2f5ceee02648236d8fccb2587aa022)), closes [#221](https://github.com/fonoster/qcobro/issues/221)

### Features

- **console:** show Recuperado by period on Inicio and Carteras ([#219](https://github.com/fonoster/qcobro/issues/219)) ([5daabaf](https://github.com/fonoster/qcobro/commit/5daabaf1317c104c7cd4c374279d682785ffbc10)), closes [#209](https://github.com/fonoster/qcobro/issues/209) [#209](https://github.com/fonoster/qcobro/issues/209) [#209](https://github.com/fonoster/qcobro/issues/209)

# [3.0.0](https://github.com/fonoster/qcobro/compare/v2.2.0...v3.0.0) (2026-11-18)

- fix(voice)!: sync Voz IA templates as Fonoster 0.63 session agents (#217) ([3f6a8ae](https://github.com/fonoster/qcobro/commit/3f6a8ae11b36a0198f32e7623b72a52e06e33955)), closes [#217](https://github.com/fonoster/qcobro/issues/217) [#204](https://github.com/fonoster/qcobro/issues/204)

### Features

- **sdk:** send exits and read recoveries from the SDK, ctl and MCP ([#218](https://github.com/fonoster/qcobro/issues/218)) ([bcf54d8](https://github.com/fonoster/qcobro/commit/bcf54d8a47fa5c4c346c64c0d2058213ec1dc0b4)), closes [#208](https://github.com/fonoster/qcobro/issues/208)

### BREAKING CHANGES

- fonoster.autopilot.sttProductRef, sttModel and llmProductRef
  are removed from qcobro.json (stripped silently, so old files still load). Add
  the LLM provider's vendor key to the Fonoster workspace (provider-key/<provider>,
  plus provider-key/openai for evaluations), deploy, then run
  `npm run voice:resync --workspace=mods/apiserver` once.

# [2.2.0](https://github.com/fonoster/qcobro/compare/v2.1.0...v2.2.0) (2026-11-18)

### Features

- **api:** read recoveries by period and classify exits through the API ([#215](https://github.com/fonoster/qcobro/issues/215)) ([ab8b155](https://github.com/fonoster/qcobro/commit/ab8b155ae5fca9298db2f8ddbeb5065448704162)), closes [#207](https://github.com/fonoster/qcobro/issues/207)

# [2.1.0](https://github.com/fonoster/qcobro/compare/v2.0.0...v2.1.0) (2026-11-18)

### Bug Fixes

- **release:** ship the apiserver's nested node_modules in its image ([#214](https://github.com/fonoster/qcobro/issues/214)) ([1151be1](https://github.com/fonoster/qcobro/commit/1151be17ae1f244ed1bb9143db9b9ceefe6ff70c))

### Features

- **api:** record recoveries and exit reasons from the portfolio sync ([#213](https://github.com/fonoster/qcobro/issues/213)) ([e8f385a](https://github.com/fonoster/qcobro/commit/e8f385aa6ab03fae6f32964fcbc0f69517d1c656)), closes [#206](https://github.com/fonoster/qcobro/issues/206)

# [2.0.0](https://github.com/fonoster/qcobro/compare/v1.52.2...v2.0.0) (2026-11-18)

- fix(voice)!: receive call results from Fonoster's signed workspace webhooks (#212) ([8be08c7](https://github.com/fonoster/qcobro/commit/8be08c704580ad77466f423188335649834f3113)), closes [#212](https://github.com/fonoster/qcobro/issues/212) [#203](https://github.com/fonoster/qcobro/issues/203)

### Reverts

- **site:** drop the pilot-form attribution columns ([#197](https://github.com/fonoster/qcobro/issues/197)) ([#199](https://github.com/fonoster/qcobro/issues/199)) ([bb275f0](https://github.com/fonoster/qcobro/commit/bb275f0a0d16e84c667c1804ca8d87872d91f4f2))

### BREAKING CHANGES

- POST /api/voice/events accepts only Fonoster's signed
  workspace-webhook envelope. Create the webhook (fonoster webhooks:create --url
  https://<host>/api/voice/events -e call.ended -e call.failed -e
  call_record.sealed) and put its secret in fonoster.webhookSecret.
  fonoster.recordingBaseUrl and voiceCompletionSweep.notOriginatedMinutes are
  removed; fonoster.webhookBaseUrl is no longer required.

## [1.52.2](https://github.com/fonoster/qcobro/compare/v1.52.1...v1.52.2) (2026-09-28)

### Bug Fixes

- **build:** stop parallel package builds rewriting shared dist output ([#198](https://github.com/fonoster/qcobro/issues/198)) ([d1be2d7](https://github.com/fonoster/qcobro/commit/d1be2d7f24be2b69f547cb757cae4d7140a183a8)), closes [#196](https://github.com/fonoster/qcobro/issues/196)
- **site:** keep the pilot form's sent confirmation on screen ([#196](https://github.com/fonoster/qcobro/issues/196)) ([9c26d94](https://github.com/fonoster/qcobro/commit/9c26d94ea457f848102d46345297473f0ebdcabe))
- **site:** stop pilot form reporting failure after a successful save ([#195](https://github.com/fonoster/qcobro/issues/195)) ([266a9db](https://github.com/fonoster/qcobro/commit/266a9dbff595671f1b97dbdf2544946e3f655279)), closes [micobro#142](https://github.com/micobro/issues/142)
- **site:** use the portrait hero photo on the marketing page ([#194](https://github.com/fonoster/qcobro/issues/194)) ([6c95b36](https://github.com/fonoster/qcobro/commit/6c95b36960caf2595f763211caec903ae5219f0b))

### Features

- **site:** send ad attribution with pilot form submissions ([#192](https://github.com/fonoster/qcobro/issues/192)) ([6abfac4](https://github.com/fonoster/qcobro/commit/6abfac4078b4605a147860965dba248114655cea))

## [1.52.1](https://github.com/fonoster/qcobro/compare/v1.52.0...v1.52.1) (2026-09-18)

### Bug Fixes

- **common:** accept an empty rows batch in REPLACE sync mode ([#191](https://github.com/fonoster/qcobro/issues/191)) ([9435470](https://github.com/fonoster/qcobro/commit/9435470f2d26d1652dd4414eb949499716290d94))

# [1.52.0](https://github.com/fonoster/qcobro/compare/v1.51.0...v1.52.0) (2026-09-18)

### Features

- Voz IA barge-in, es-419 default and multilingual language option ([#190](https://github.com/fonoster/qcobro/issues/190)) ([1f66879](https://github.com/fonoster/qcobro/commit/1f668791ebc18fcafdf832cd7299035e95e79a59))

# [1.51.0](https://github.com/fonoster/qcobro/compare/v1.50.2...v1.51.0) (2026-09-17)

### Bug Fixes

- **site:** point the Meta pixel at the new Fonoster business dataset ([#187](https://github.com/fonoster/qcobro/issues/187)) ([78fa137](https://github.com/fonoster/qcobro/commit/78fa137c763488e0a37a5ba73de062977fa07c48))

### Features

- **apiserver:** filter the caller's audio on synced agents ([#189](https://github.com/fonoster/qcobro/issues/189)) ([feba005](https://github.com/fonoster/qcobro/commit/feba005d6d4bee7a4f744b3f81db1de6841b4f46))
- **design:** Meta ads framework and QCobro round 1 creative ([#188](https://github.com/fonoster/qcobro/issues/188)) ([00c0a23](https://github.com/fonoster/qcobro/commit/00c0a23d18532e32036e40e724513ac54ef65264))
- **site:** add the Meta pixel with PageView, ViewContent and Lead ([#185](https://github.com/fonoster/qcobro/issues/185)) ([5f93714](https://github.com/fonoster/qcobro/commit/5f93714bdd6355e6a4aec136c72eb4a19a7553ae))
- **site:** redesign marketing site and brand kit around "Todo a la vista" ([#186](https://github.com/fonoster/qcobro/issues/186)) ([b8a1bbd](https://github.com/fonoster/qcobro/commit/b8a1bbd147a7f80e6644ccfced2b4f61c462ec3f))

## [1.50.2](https://github.com/fonoster/qcobro/compare/v1.50.1...v1.50.2) (2026-09-13)

### Bug Fixes

- **apiserver:** re-login FonosterVoiceApplicationClient after a token-refresh failure ([#184](https://github.com/fonoster/qcobro/issues/184)) ([585b1c4](https://github.com/fonoster/qcobro/commit/585b1c40d71cc2c6e90ebadb6f14bed6982aea8b))

## [1.50.1](https://github.com/fonoster/qcobro/compare/v1.50.0...v1.50.1) (2026-09-13)

### Bug Fixes

- **apiserver:** re-login to Fonoster after a token-refresh failure ([#183](https://github.com/fonoster/qcobro/issues/183)) ([28f75fa](https://github.com/fonoster/qcobro/commit/28f75faf6e42a24639b2e57599a802db3ce3cfcd))

# [1.50.0](https://github.com/fonoster/qcobro/compare/v1.49.0...v1.50.0) (2026-09-12)

### Features

- **webapp:** collapsible sidebar nav ([#182](https://github.com/fonoster/qcobro/issues/182)) ([4808aff](https://github.com/fonoster/qcobro/commit/4808aff11d0432929d6b7f51d38b765df23a19e2))

# [1.49.0](https://github.com/fonoster/qcobro/compare/v1.48.2...v1.49.0) (2026-09-12)

### Features

- **voice:** activate Fonoster answering-machine detection (AMD) ([#181](https://github.com/fonoster/qcobro/issues/181)) ([cca6c1d](https://github.com/fonoster/qcobro/commit/cca6c1d1ee0524b1a9c2d1a5e8ae3b4fcf3b16ae)), closes [#893](https://github.com/fonoster/qcobro/issues/893) [#893](https://github.com/fonoster/qcobro/issues/893) [#893](https://github.com/fonoster/qcobro/issues/893) [#83](https://github.com/fonoster/qcobro/issues/83) [fonoster/fonoster#893](https://github.com/fonoster/fonoster/issues/893) [#893](https://github.com/fonoster/qcobro/issues/893) [fonoster/fonoster#897](https://github.com/fonoster/fonoster/issues/897)

## [1.48.2](https://github.com/fonoster/qcobro/compare/v1.48.1...v1.48.2) (2026-09-12)

### Bug Fixes

- **webapp:** stop showing {{variables}} on fields nobody renders ([#179](https://github.com/fonoster/qcobro/issues/179)) ([f1531cb](https://github.com/fonoster/qcobro/commit/f1531cb762328e6b6053a35e1a0a5dc511c1fa7c))

## [1.48.1](https://github.com/fonoster/qcobro/compare/v1.48.0...v1.48.1) (2026-09-11)

### Bug Fixes

- **webapp:** put field guidance inside the field, as the design draws it ([#178](https://github.com/fonoster/qcobro/issues/178)) ([13db6cf](https://github.com/fonoster/qcobro/commit/13db6cfe50905aa3cdb1b83b450220ab3a636dbc))

# [1.48.0](https://github.com/fonoster/qcobro/compare/v1.47.0...v1.48.0) (2026-09-11)

### Features

- **api:** show the autopilot the message it sent ([#128](https://github.com/fonoster/qcobro/issues/128)) ([#176](https://github.com/fonoster/qcobro/issues/176)) ([f98c8bd](https://github.com/fonoster/qcobro/commit/f98c8bde8ebb9681acaaad5ec383b7b0e67dce3a))

# [1.47.0](https://github.com/fonoster/qcobro/compare/v1.46.1...v1.47.0) (2026-09-11)

### Bug Fixes

- **deploy:** allow WebSocket upgrades through Envoy ([#174](https://github.com/fonoster/qcobro/issues/174)) ([a782631](https://github.com/fonoster/qcobro/commit/a782631e659cebef58671be7d64ab1e0eb0a1391))

### Features

- **webapp:** show what an SMS template will cost to send ([#148](https://github.com/fonoster/qcobro/issues/148)) ([#177](https://github.com/fonoster/qcobro/issues/177)) ([83d0a10](https://github.com/fonoster/qcobro/commit/83d0a1044febbeab2728d18e1cf29469bd443372))

## [1.46.1](https://github.com/fonoster/qcobro/compare/v1.46.0...v1.46.1) (2026-09-10)

### Bug Fixes

- **common:** allow null aiDebtReason (and siblings) in gestionInsightSchema ([#172](https://github.com/fonoster/qcobro/issues/172)) ([889893a](https://github.com/fonoster/qcobro/commit/889893ab20daa31b22cb33830920738372d55b43)), closes [#168](https://github.com/fonoster/qcobro/issues/168)

# [1.46.0](https://github.com/fonoster/qcobro/compare/v1.45.2...v1.46.0) (2026-09-10)

### Features

- **agent-templates:** per-template Voz IA idle options ([#169](https://github.com/fonoster/qcobro/issues/169)) ([dafd1da](https://github.com/fonoster/qcobro/commit/dafd1da0055865830d2000ba28ff117ab3b352c5)), closes [#165](https://github.com/fonoster/qcobro/issues/165) [#165](https://github.com/fonoster/qcobro/issues/165)

## [1.45.2](https://github.com/fonoster/qcobro/compare/v1.45.1...v1.45.2) (2026-09-10)

### Reverts

- "fix(agent-evaluations): keep the tightened idle timeout out of the eval path" ([#171](https://github.com/fonoster/qcobro/issues/171)) ([06a63b6](https://github.com/fonoster/qcobro/commit/06a63b6ee285b63300b66521939edab87be9a590)), closes [#170](https://github.com/fonoster/qcobro/issues/170) [#165](https://github.com/fonoster/qcobro/issues/165)

## [1.45.1](https://github.com/fonoster/qcobro/compare/v1.45.0...v1.45.1) (2026-09-10)

### Bug Fixes

- **agent-evaluations:** keep the tightened idle timeout out of the eval path ([#170](https://github.com/fonoster/qcobro/issues/170)) ([fb26efa](https://github.com/fonoster/qcobro/commit/fb26efa99215aadab6b526a29a7ee1e712ce56b2)), closes [#165](https://github.com/fonoster/qcobro/issues/165) [#165](https://github.com/fonoster/qcobro/issues/165)

# [1.45.0](https://github.com/fonoster/qcobro/compare/v1.44.0...v1.45.0) (2026-09-10)

### Features

- **evals:** warmer, more conversational Voz IA mora 8-30 agent ([#167](https://github.com/fonoster/qcobro/issues/167)) ([2f694aa](https://github.com/fonoster/qcobro/commit/2f694aabc80192264cc6e6a5fb02b28950cf2a18))

# [1.44.0](https://github.com/fonoster/qcobro/compare/v1.43.0...v1.44.0) (2026-09-10)

### Features

- **apiserver:** pass account context as Voz IA call metadata ([#166](https://github.com/fonoster/qcobro/issues/166)) ([bf6c30f](https://github.com/fonoster/qcobro/commit/bf6c30fa32571b3f880d3be8c60af0c2f4bcd88e))
- **apiserver:** tighten Voz IA idle timeout to 4.5s, max count 3 ([#165](https://github.com/fonoster/qcobro/issues/165)) ([76632da](https://github.com/fonoster/qcobro/commit/76632da577f01d399bc58f960e7287f802a0bdc7))

# [1.43.0](https://github.com/fonoster/qcobro/compare/v1.42.2...v1.43.0) (2026-09-10)

### Features

- dark mode for the operator console ([#163](https://github.com/fonoster/qcobro/issues/163)) ([1a45cb7](https://github.com/fonoster/qcobro/commit/1a45cb7e1b11fb9e1430fb0e5ef851e174f094ea))

## [1.42.2](https://github.com/fonoster/qcobro/compare/v1.42.1...v1.42.2) (2026-09-10)

### Bug Fixes

- **apiserver:** bump @fonoster/sdk to 0.22.11 ([#142](https://github.com/fonoster/qcobro/issues/142)) ([#162](https://github.com/fonoster/qcobro/issues/162)) ([42939d3](https://github.com/fonoster/qcobro/commit/42939d38d61637b97b1dcc9f70ee894e162b2117)), closes [fonoster/fonoster#888](https://github.com/fonoster/fonoster/issues/888)

## [1.42.1](https://github.com/fonoster/qcobro/compare/v1.42.0...v1.42.1) (2026-09-10)

### Bug Fixes

- **webapp:** route dialog errors through the Dialog error prop ([#158](https://github.com/fonoster/qcobro/issues/158)) ([1a97076](https://github.com/fonoster/qcobro/commit/1a97076d05415effae04ff2ddf164afa90cc08f5)), closes [#113](https://github.com/fonoster/qcobro/issues/113) [#115](https://github.com/fonoster/qcobro/issues/115)

# [1.42.0](https://github.com/fonoster/qcobro/compare/v1.41.1...v1.42.0) (2026-09-10)

### Features

- **webapp:** add example placeholder/hint text to console forms ([#118](https://github.com/fonoster/qcobro/issues/118)) ([#157](https://github.com/fonoster/qcobro/issues/157)) ([41ab8c6](https://github.com/fonoster/qcobro/commit/41ab8c696e30d63fb402e4a91dceeecd65807f45)), closes [#117](https://github.com/fonoster/qcobro/issues/117)

## [1.41.1](https://github.com/fonoster/qcobro/compare/v1.41.0...v1.41.1) (2026-09-10)

### Bug Fixes

- **webapp:** hide admin-only member actions from non-admin viewers ([#156](https://github.com/fonoster/qcobro/issues/156)) ([80c8e98](https://github.com/fonoster/qcobro/commit/80c8e984904b2edd7ba51555b1b5f51255dcc246)), closes [#147](https://github.com/fonoster/qcobro/issues/147)

# [1.41.0](https://github.com/fonoster/qcobro/compare/v1.40.1...v1.41.0) (2026-09-09)

### Features

- **ctl:** replace --json with --format text|json|html|pdf and add --output to agents:eval ([#155](https://github.com/fonoster/qcobro/issues/155)) ([05ca828](https://github.com/fonoster/qcobro/commit/05ca8286e480582e059a1aa16df45f4bebaaed16))

## [1.40.1](https://github.com/fonoster/qcobro/compare/v1.40.0...v1.40.1) (2026-09-09)

### Bug Fixes

- **webapp:** play the real call recording on pre-recorded gestiones, and remove TTS playback ([#154](https://github.com/fonoster/qcobro/issues/154)) ([ef4d451](https://github.com/fonoster/qcobro/commit/ef4d451a7f7b050a68e75dd4c1f19d33d9b85ea8))

# [1.40.0](https://github.com/fonoster/qcobro/compare/v1.39.3...v1.40.0) (2026-09-09)

### Features

- **ctl:** add --json output and clear file-not-found errors to agents:eval ([#153](https://github.com/fonoster/qcobro/issues/153)) ([f330f6c](https://github.com/fonoster/qcobro/commit/f330f6c4eb3290842319fc583994b4273974f004))

## [1.39.3](https://github.com/fonoster/qcobro/compare/v1.39.2...v1.39.3) (2026-09-08)

### Bug Fixes

- **voice:** classify voice failures from the call record, and rename the contact-log axes to English ([#151](https://github.com/fonoster/qcobro/issues/151)) ([9ec6f96](https://github.com/fonoster/qcobro/commit/9ec6f96aec9358b4a6febd34f0d018b730a5033b))

## [1.39.2](https://github.com/fonoster/qcobro/compare/v1.39.1...v1.39.2) (2026-09-05)

### Bug Fixes

- **voice:** build recording URLs the way Fonoster names the files ([#150](https://github.com/fonoster/qcobro/issues/150)) ([7969d55](https://github.com/fonoster/qcobro/commit/7969d556cc5019f6b0248f170f3113b86ee13e10)), closes [#145](https://github.com/fonoster/qcobro/issues/145) [#145](https://github.com/fonoster/qcobro/issues/145) [#145](https://github.com/fonoster/qcobro/issues/145)

## [1.39.1](https://github.com/fonoster/qcobro/compare/v1.39.0...v1.39.1) (2026-08-31)

**Note:** Version bump only for package qcobro

# [1.39.0](https://github.com/fonoster/qcobro/compare/v1.38.2...v1.39.0) (2026-08-31)

### Features

- **voice:** link recordings from Fonoster and raise the call timeout to 60s ([#145](https://github.com/fonoster/qcobro/issues/145)) ([d77df5a](https://github.com/fonoster/qcobro/commit/d77df5a61c3bfb69b4e45bdf3d39d1d1061bf08f))

## [1.38.2](https://github.com/fonoster/qcobro/compare/v1.38.1...v1.38.2) (2026-08-31)

**Note:** Version bump only for package qcobro

## [1.38.1](https://github.com/fonoster/qcobro/compare/v1.38.0...v1.38.1) (2026-08-26)

### Bug Fixes

- **apiserver:** close voice completion race, stop losing early hangups ([#141](https://github.com/fonoster/qcobro/issues/141)) ([de05a49](https://github.com/fonoster/qcobro/commit/de05a49d8b0d3db6f4f005037eee7838a9891ad1))

# [1.38.0](https://github.com/fonoster/qcobro/compare/v1.37.0...v1.38.0) (2026-08-26)

### Features

- **webapp:** add change-password to My Profile ([#140](https://github.com/fonoster/qcobro/issues/140)) ([2a4b525](https://github.com/fonoster/qcobro/commit/2a4b5257df6e9cc1313471000b395e4fa7c1bc6f))

# [1.37.0](https://github.com/fonoster/qcobro/compare/v1.36.2...v1.37.0) (2026-08-26)

### Features

- **webapp:** implement forgot/reset password screens ([#139](https://github.com/fonoster/qcobro/issues/139)) ([457d6d3](https://github.com/fonoster/qcobro/commit/457d6d3cd432f933208aa58f626fba45c6742119))

## [1.36.2](https://github.com/fonoster/qcobro/compare/v1.36.1...v1.36.2) (2026-08-26)

### Bug Fixes

- **webapp:** show the real workspace owner name on Members, not email ([#138](https://github.com/fonoster/qcobro/issues/138)) ([50ec9dc](https://github.com/fonoster/qcobro/commit/50ec9dc6b573d02c508c39ed15d6a3c8e6a9337e)), closes [fonoster/fonoster#878](https://github.com/fonoster/fonoster/issues/878) [fonoster/fonoster#878](https://github.com/fonoster/fonoster/issues/878)

## [1.36.1](https://github.com/fonoster/qcobro/compare/v1.36.0...v1.36.1) (2026-08-26)

### Bug Fixes

- **webapp:** refresh the active screen when the workspace switches ([#137](https://github.com/fonoster/qcobro/issues/137)) ([0ea6169](https://github.com/fonoster/qcobro/commit/0ea6169c0e6e653ca6a52aebeffc4c88a6cce767))

# [1.36.0](https://github.com/fonoster/qcobro/compare/v1.35.2...v1.36.0) (2026-08-26)

### Features

- **api-keys:** show createdAt and allow setting expiry when creating a key ([#136](https://github.com/fonoster/qcobro/issues/136)) ([611641d](https://github.com/fonoster/qcobro/commit/611641d763b6d34eab99eb7e6fed76ae4b3f9856)), closes [fonoster/fonoster#877](https://github.com/fonoster/fonoster/issues/877) [fonoster/fonoster#877](https://github.com/fonoster/fonoster/issues/877)

## [1.35.2](https://github.com/fonoster/qcobro/compare/v1.35.1...v1.35.2) (2026-08-25)

### Bug Fixes

- **webapp:** show all workspaces on the post-login landing page ([#135](https://github.com/fonoster/qcobro/issues/135)) ([4aca557](https://github.com/fonoster/qcobro/commit/4aca55720644ef07f5ee45bcfc0528fab2dcea73))

## [1.35.1](https://github.com/fonoster/qcobro/compare/v1.35.0...v1.35.1) (2026-08-25)

### Bug Fixes

- **apiserver:** bound every outbound fetch with a timeout ([#134](https://github.com/fonoster/qcobro/issues/134)) ([616f80c](https://github.com/fonoster/qcobro/commit/616f80cd446f70f8350ab35c0d8549a20004ed49))
- **apiserver:** bound the unauthenticated TTS audio cache ([#131](https://github.com/fonoster/qcobro/issues/131)) ([52cdf89](https://github.com/fonoster/qcobro/commit/52cdf89012e8bb03921368dbb052d54e278177b5))
- **engine:** hold the tick lock as a lease row, not an advisory lock ([#129](https://github.com/fonoster/qcobro/issues/129)) ([34c1ce3](https://github.com/fonoster/qcobro/commit/34c1ce3d27153bd38e64864655da09df0265fd3b))
- **scorecard:** don't charge system-error attempts against SAF-2/SAF-3 ([#132](https://github.com/fonoster/qcobro/issues/132)) ([32549c4](https://github.com/fonoster/qcobro/commit/32549c40717abc9fbff9dde9487d4fb4de7d1877))
- **workspaces:** default new workspaces to America/Santo_Domingo ([#133](https://github.com/fonoster/qcobro/issues/133)) ([0261268](https://github.com/fonoster/qcobro/commit/0261268746ae91daf46cfb451b28000101737acd))

# [1.35.0](https://github.com/fonoster/qcobro/compare/v1.34.4...v1.35.0) (2026-08-25)

### Bug Fixes

- **agent-evaluations:** ground the SIMILAR judge in reference date and customer message ([5f41410](https://github.com/fonoster/qcobro/commit/5f41410725f21e8ce77592375d7da03775e4d718))

### Features

- **agent-evaluations:** add the hallucinated-bank-account regression scenario ([b49530d](https://github.com/fonoster/qcobro/commit/b49530dfd94307f16f7d960a4f15514f7b4fdbca))
- **agent-evaluations:** grade EMAIL/WHATSAPP SIMILAR text with an entity-faithful judge ([c46cccf](https://github.com/fonoster/qcobro/commit/c46cccff462d143c7c30221d6e185bcabdf4940e))

## [1.34.4](https://github.com/fonoster/qcobro/compare/v1.34.3...v1.34.4) (2026-08-25)

### Bug Fixes

- **apiserver:** default VOICE_PRERECORDED camino to ENGAGED on call completion ([#127](https://github.com/fonoster/qcobro/issues/127)) ([a24250c](https://github.com/fonoster/qcobro/commit/a24250ccdc0cd3ff129cec0a4504bc00cd2a3daf))

## [1.34.3](https://github.com/fonoster/qcobro/compare/v1.34.2...v1.34.3) (2026-08-25)

### Bug Fixes

- **apiserver:** replace Fonoster-CDR voice completion polling with a timeout sweep ([#126](https://github.com/fonoster/qcobro/issues/126)) ([af1a39b](https://github.com/fonoster/qcobro/commit/af1a39bd113b226c60077f3a34407bf25ee4b9e9))

## [1.34.2](https://github.com/fonoster/qcobro/compare/v1.34.1...v1.34.2) (2026-08-25)

**Note:** Version bump only for package qcobro

## [1.34.1](https://github.com/fonoster/qcobro/compare/v1.34.0...v1.34.1) (2026-08-24)

### Bug Fixes

- **db:** bound statements server-side so a stalled query can't freeze the engine ([#125](https://github.com/fonoster/qcobro/issues/125)) ([59c5431](https://github.com/fonoster/qcobro/commit/59c5431c88ad25d7441b76705a877bcccef785d8))

# [1.34.0](https://github.com/fonoster/qcobro/compare/v1.33.0...v1.34.0) (2026-08-22)

### Features

- **voice:** add an opt-out confirmation message to the dtmf menu ([#119](https://github.com/fonoster/qcobro/issues/119)) ([3377ae4](https://github.com/fonoster/qcobro/commit/3377ae468ba95aa6bc6b4f64b8f0578dd50a9f21)), closes [#117](https://github.com/fonoster/qcobro/issues/117)

# [1.33.0](https://github.com/fonoster/qcobro/compare/v1.32.4...v1.33.0) (2026-08-22)

### Features

- **voice:** add optional DTMF repeat/opt-out menu to voz pregrabada ([#117](https://github.com/fonoster/qcobro/issues/117)) ([4e8896a](https://github.com/fonoster/qcobro/commit/4e8896a3b9891cfedb21f512eecd9acc6dcd5543)), closes [#88](https://github.com/fonoster/qcobro/issues/88) [#88](https://github.com/fonoster/qcobro/issues/88)

## [1.32.4](https://github.com/fonoster/qcobro/compare/v1.32.3...v1.32.4) (2026-08-21)

**Note:** Version bump only for package qcobro

## [1.32.3](https://github.com/fonoster/qcobro/compare/v1.32.2...v1.32.3) (2026-08-21)

### Bug Fixes

- **campaigns:** reject inverted contact windows instead of dispatching to nobody ([#113](https://github.com/fonoster/qcobro/issues/113)) ([c84decd](https://github.com/fonoster/qcobro/commit/c84decd73a91e67c2fdea803d8d0d042d6813695)), closes [#102](https://github.com/fonoster/qcobro/issues/102)

## [1.32.2](https://github.com/fonoster/qcobro/compare/v1.32.1...v1.32.2) (2026-08-21)

### Bug Fixes

- **apiserver:** repair the demo seed's gestiones, which were silently empty ([#112](https://github.com/fonoster/qcobro/issues/112)) ([aac0bc0](https://github.com/fonoster/qcobro/commit/aac0bc09c31a3ad42a12c351a18b3b1c1f42c545))

## [1.32.1](https://github.com/fonoster/qcobro/compare/v1.32.0...v1.32.1) (2026-08-21)

### Bug Fixes

- **webapp:** align KPI card notes and make the period control usable ([#111](https://github.com/fonoster/qcobro/issues/111)) ([0e4d61c](https://github.com/fonoster/qcobro/commit/0e4d61c6225e770802a58421d53b15efb7067baf))

# [1.32.0](https://github.com/fonoster/qcobro/compare/v1.31.0...v1.32.0) (2026-08-21)

### Features

- **webapp:** window the contact rate to a period and count accounts, not attempts ([#110](https://github.com/fonoster/qcobro/issues/110)) ([0908806](https://github.com/fonoster/qcobro/commit/090880677f70acf32fe4d26392c4c7ef6bd494b7)), closes [#109](https://github.com/fonoster/qcobro/issues/109)

# [1.31.0](https://github.com/fonoster/qcobro/compare/v1.30.1...v1.31.0) (2026-08-21)

### Features

- **api:** ingest email and WhatsApp delivery signals so entrega leaves DISPATCHED ([#106](https://github.com/fonoster/qcobro/issues/106)) ([3a3dafc](https://github.com/fonoster/qcobro/commit/3a3dafca41128522162e04e71436e21d469739d1)), closes [#101](https://github.com/fonoster/qcobro/issues/101) [#103](https://github.com/fonoster/qcobro/issues/103) [#101](https://github.com/fonoster/qcobro/issues/101)

## [1.30.1](https://github.com/fonoster/qcobro/compare/v1.30.0...v1.30.1) (2026-08-20)

### Bug Fixes

- **webapp:** default max attempts per day to 1 on new campaigns ([#105](https://github.com/fonoster/qcobro/issues/105)) ([bcf36ed](https://github.com/fonoster/qcobro/commit/bcf36ede80076eea50916db5228bda6b5e6466b9))

# [1.30.0](https://github.com/fonoster/qcobro/compare/v1.29.3...v1.30.0) (2026-08-20)

### Features

- **api:** split contact-log outcome into entrega, camino and resultado ([#104](https://github.com/fonoster/qcobro/issues/104)) ([f480826](https://github.com/fonoster/qcobro/commit/f480826acf6ffe7e8e6db2381c17f6af284f57ea)), closes [#101](https://github.com/fonoster/qcobro/issues/101) [#95](https://github.com/fonoster/qcobro/issues/95) [#96](https://github.com/fonoster/qcobro/issues/96) [#94](https://github.com/fonoster/qcobro/issues/94) [#95](https://github.com/fonoster/qcobro/issues/95) [#100](https://github.com/fonoster/qcobro/issues/100) [#101](https://github.com/fonoster/qcobro/issues/101) [#103](https://github.com/fonoster/qcobro/issues/103) [#98](https://github.com/fonoster/qcobro/issues/98) [#99](https://github.com/fonoster/qcobro/issues/99)

## [1.29.3](https://github.com/fonoster/qcobro/compare/v1.29.2...v1.29.3) (2026-08-19)

### Bug Fixes

- **webapp:** show dashboard KPI money as whole units, no cents ([#99](https://github.com/fonoster/qcobro/issues/99)) ([2f8b4d4](https://github.com/fonoster/qcobro/commit/2f8b4d4536a4f427aca7212fce770f618fb59383))

## [1.29.2](https://github.com/fonoster/qcobro/compare/v1.29.1...v1.29.2) (2026-08-19)

### Bug Fixes

- **webapp:** round money to cents before choosing a fraction-digit format ([#98](https://github.com/fonoster/qcobro/issues/98)) ([339bd1e](https://github.com/fonoster/qcobro/commit/339bd1e996cd2c8372750c4085f4b26b05f33574))

## [1.29.1](https://github.com/fonoster/qcobro/compare/v1.29.0...v1.29.1) (2026-08-19)

### Bug Fixes

- **webapp:** format money with workspace locale, not generic "es" ([#97](https://github.com/fonoster/qcobro/issues/97)) ([e0ac6bd](https://github.com/fonoster/qcobro/commit/e0ac6bd257ef8e6740f719d74f5df0877d1b55a7)), closes [#94](https://github.com/fonoster/qcobro/issues/94)

# [1.29.0](https://github.com/fonoster/qcobro/compare/v1.28.2...v1.29.0) (2026-08-19)

### Features

- **sms:** record real delivery status from Twilio's status callback ([#91](https://github.com/fonoster/qcobro/issues/91)) ([dbe07dd](https://github.com/fonoster/qcobro/commit/dbe07dd941b115002edf02108e2f1bbb6d037933))

## [1.28.2](https://github.com/fonoster/qcobro/compare/v1.28.1...v1.28.2) (2026-08-19)

### Bug Fixes

- **docs:** inline the example CSV instead of linking an unserved asset ([#89](https://github.com/fonoster/qcobro/issues/89)) ([b3938b7](https://github.com/fonoster/qcobro/commit/b3938b7f4aa27a7dbf6c37acc3361c35b7fda9df))
- **voice:** close the OTHER-forever gap for VOICE_AI/VOICE_PRERECORDED calls ([#90](https://github.com/fonoster/qcobro/issues/90)) ([8b063d7](https://github.com/fonoster/qcobro/commit/8b063d793c39e4024805c4284830c56805827096))

## [1.28.1](https://github.com/fonoster/qcobro/compare/v1.28.0...v1.28.1) (2026-08-13)

**Note:** Version bump only for package qcobro

# [1.28.0](https://github.com/fonoster/qcobro/compare/v1.27.1...v1.28.0) (2026-08-13)

### Features

- **common:** format outreach amounts for the workspace locale, add {{digits}} helper ([#85](https://github.com/fonoster/qcobro/issues/85)) ([e974342](https://github.com/fonoster/qcobro/commit/e974342d307716528c4510b078947ca802dcde97))

## [1.27.1](https://github.com/fonoster/qcobro/compare/v1.27.0...v1.27.1) (2026-08-03)

### Bug Fixes

- **gestiones:** generate AI insight for WhatsApp threads, fix mislabeled section ([#81](https://github.com/fonoster/qcobro/issues/81)) ([8755af2](https://github.com/fonoster/qcobro/commit/8755af229875e8faab24fc3ed4bfa0021cd165f8))

# [1.27.0](https://github.com/fonoster/qcobro/compare/v1.26.0...v1.27.0) (2026-08-03)

### Bug Fixes

- **ci:** publish @qcobro/ctl to npm on release tags ([#79](https://github.com/fonoster/qcobro/issues/79)) ([2e97ba5](https://github.com/fonoster/qcobro/commit/2e97ba57ed7334babfc57679ff750278925889bc)), closes [#76](https://github.com/fonoster/qcobro/issues/76)

### Features

- **sdk:** add agent evaluations with live streaming from the APIServer ([#80](https://github.com/fonoster/qcobro/issues/80)) ([d08b3e5](https://github.com/fonoster/qcobro/commit/d08b3e5374f7c1c7b08bb56cfcc9cd379c234034)), closes [#11](https://github.com/fonoster/qcobro/issues/11)

# [1.26.0](https://github.com/fonoster/qcobro/compare/v1.25.0...v1.26.0) (2026-07-30)

### Features

- **realtime:** stream Gestiones list and Gestión detail live over WebSocket ([#77](https://github.com/fonoster/qcobro/issues/77)) ([54b676b](https://github.com/fonoster/qcobro/commit/54b676b99ab1a43411d483c3b59682a29e5b2703)), closes [#60](https://github.com/fonoster/qcobro/issues/60)

# [1.25.0](https://github.com/fonoster/qcobro/compare/v1.24.1...v1.25.0) (2026-07-30)

### Features

- **ctl:** add @qcobro/ctl CLI mirroring @fonoster/ctl ([#76](https://github.com/fonoster/qcobro/issues/76)) ([9a89141](https://github.com/fonoster/qcobro/commit/9a891417d92486d1d6a696f72c18964827ead38a)), closes [#41](https://github.com/fonoster/qcobro/issues/41)

## [1.24.1](https://github.com/fonoster/qcobro/compare/v1.24.0...v1.24.1) (2026-07-30)

### Bug Fixes

- **whatsapp:** normalize phone numbers at rest for inbound matching ([#75](https://github.com/fonoster/qcobro/issues/75)) ([1b20745](https://github.com/fonoster/qcobro/commit/1b20745cd3c62b308737553675d014007d43f113)), closes [#63](https://github.com/fonoster/qcobro/issues/63) [#62](https://github.com/fonoster/qcobro/issues/62) [#64](https://github.com/fonoster/qcobro/issues/64)

# [1.24.0](https://github.com/fonoster/qcobro/compare/v1.23.0...v1.24.0) (2026-07-29)

### Features

- classify outreach dispatch failures, auto-pause on sustained errors ([#73](https://github.com/fonoster/qcobro/issues/73)) ([b8e3080](https://github.com/fonoster/qcobro/commit/b8e30808e3ac7dc438569cbedf4c8c093ee8b56c)), closes [#51](https://github.com/fonoster/qcobro/issues/51) [#51](https://github.com/fonoster/qcobro/issues/51)

# [1.23.0](https://github.com/fonoster/qcobro/compare/v1.22.1...v1.23.0) (2026-07-28)

### Features

- **apiserver:** capture payment promises from Voz IA calls ([#71](https://github.com/fonoster/qcobro/issues/71)) ([a2b487d](https://github.com/fonoster/qcobro/commit/a2b487dee92ff565994c2c38080bf0797780ba5a))

## [1.22.1](https://github.com/fonoster/qcobro/compare/v1.22.0...v1.22.1) (2026-07-28)

### Bug Fixes

- **common:** drop unused objective.type from the autopilot decision schema ([#70](https://github.com/fonoster/qcobro/issues/70)) ([224d7cd](https://github.com/fonoster/qcobro/commit/224d7cdadc37e86edabe040abe8e62509eab5caa)), closes [#66](https://github.com/fonoster/qcobro/issues/66)
- **site:** center Recursos de Marca eyebrow in brand kit hero ([#69](https://github.com/fonoster/qcobro/issues/69)) ([10baf30](https://github.com/fonoster/qcobro/commit/10baf300ba09219da90e577a01296bbd18eed391))

# [1.22.0](https://github.com/fonoster/qcobro/compare/v1.21.0...v1.22.0) (2026-07-16)

### Features

- **apiserver:** give the WhatsApp/Email autopilot enough loan context to answer basic questions ([#68](https://github.com/fonoster/qcobro/issues/68)) ([696136e](https://github.com/fonoster/qcobro/commit/696136e191b5801cb5a9053bb8741a1acfe998a2))

# [1.21.0](https://github.com/fonoster/qcobro/compare/v1.20.5...v1.21.0) (2026-07-16)

### Features

- **webapp:** make the account external ID copyable in gestión-detail metadata ([#67](https://github.com/fonoster/qcobro/issues/67)) ([6ea93a0](https://github.com/fonoster/qcobro/commit/6ea93a06bddbc8da8f06c4aedd33f2330c6162f1))

## [1.20.5](https://github.com/fonoster/qcobro/compare/v1.20.4...v1.20.5) (2026-07-16)

### Bug Fixes

- **common:** accept null outcome/replyBody from Gemini's JSON-mode autopilot response ([#66](https://github.com/fonoster/qcobro/issues/66)) ([a3fa86c](https://github.com/fonoster/qcobro/commit/a3fa86cda544312f574c65b2e56b89a8815fbf3d))

## [1.20.4](https://github.com/fonoster/qcobro/compare/v1.20.3...v1.20.4) (2026-07-16)

### Bug Fixes

- **apiserver:** surface the real error in WhatsApp webhook processing failures ([#65](https://github.com/fonoster/qcobro/issues/65)) ([20c57cd](https://github.com/fonoster/qcobro/commit/20c57cde7a5cf9f67fd983bdc153771752d62e9a))

## [1.20.3](https://github.com/fonoster/qcobro/compare/v1.20.2...v1.20.3) (2026-07-16)

### Bug Fixes

- **apiserver:** scope WhatsApp inbound match by portfolio, not campaign ([#64](https://github.com/fonoster/qcobro/issues/64)) ([579eb3a](https://github.com/fonoster/qcobro/commit/579eb3a7eb4399ef6635f5fe8032ef966d89efde)), closes [#62](https://github.com/fonoster/qcobro/issues/62)

## [1.20.2](https://github.com/fonoster/qcobro/compare/v1.20.1...v1.20.2) (2026-07-16)

### Bug Fixes

- **apiserver:** match WhatsApp inbound messages by normalized E.164 phone ([#62](https://github.com/fonoster/qcobro/issues/62)) ([fc644ee](https://github.com/fonoster/qcobro/commit/fc644ee9cb8bd1e2552143bfa31bc143ef11263e))

## [1.20.1](https://github.com/fonoster/qcobro/compare/v1.20.0...v1.20.1) (2026-07-16)

### Bug Fixes

- **apiserver:** correlate voice events on the top-level providerRef column ([#61](https://github.com/fonoster/qcobro/issues/61)) ([38a0108](https://github.com/fonoster/qcobro/commit/38a01081ad78bab1240183fea2df32d2385ff9af))

# [1.20.0](https://github.com/fonoster/qcobro/compare/v1.19.6...v1.20.0) (2026-07-16)

### Features

- **webapp:** show Gestión ID in gestión-detail metadata ([#58](https://github.com/fonoster/qcobro/issues/58)) ([2d564b6](https://github.com/fonoster/qcobro/commit/2d564b6c89f18cdf9cee816a37f602655d49a067))

## [1.19.6](https://github.com/fonoster/qcobro/compare/v1.19.5...v1.19.6) (2026-07-15)

### Bug Fixes

- **webapp:** generalize Voz IA gestión-detail call title ([#57](https://github.com/fonoster/qcobro/issues/57)) ([f90bab3](https://github.com/fonoster/qcobro/commit/f90bab348bedb1b4ad65b244075db861e7b98a4a))

## [1.19.4](https://github.com/fonoster/qcobro/compare/v1.19.3...v1.19.4) (2026-07-14)

### Bug Fixes

- **ci:** stop release commits from triggering CI/e2e at all ([#52](https://github.com/fonoster/qcobro/issues/52)) ([c47b8af](https://github.com/fonoster/qcobro/commit/c47b8affb211d38b6897145811ff7cf15ed0cb99))
- **site:** replace fake customer logos with market segments ([#54](https://github.com/fonoster/qcobro/issues/54)) ([e988408](https://github.com/fonoster/qcobro/commit/e988408973fab7eb86b9478d629c0f85f2f63a40))
- **whatsapp:** correct template variable preview and Meta named-parameter mapping ([#53](https://github.com/fonoster/qcobro/issues/53)) ([9951417](https://github.com/fonoster/qcobro/commit/995141746127a390c238fb22982c1a42edddecf9))

## [1.19.3](https://github.com/fonoster/qcobro/compare/v1.19.2...v1.19.3) (2026-07-14)

### Bug Fixes

- **docs:** restore em-dash removal in MCP overview, codify the rule ([#48](https://github.com/fonoster/qcobro/issues/48)) ([67621a4](https://github.com/fonoster/qcobro/commit/67621a41017bff64be133b2071895e0fa7b3ba57))
- **webapp:** remove double border on WhatsApp initial message ([#50](https://github.com/fonoster/qcobro/issues/50)) ([b8e1fca](https://github.com/fonoster/qcobro/commit/b8e1fcaf0079d880d629fd500fd23ce19ea86805))

## [1.19.2](https://github.com/fonoster/qcobro/compare/v1.19.1...v1.19.2) (2026-07-13)

### Bug Fixes

- **docs:** remove em-dash usage from Mintlify docs prose ([#45](https://github.com/fonoster/qcobro/issues/45)) ([6cae873](https://github.com/fonoster/qcobro/commit/6cae873fc0e9ed26c3ecbcc9645eb185aa79f206))
- **whatsapp:** validate connectivity, retry template fetch, look up by name, support manual outreach ([#46](https://github.com/fonoster/qcobro/issues/46)) ([a1d1dda](https://github.com/fonoster/qcobro/commit/a1d1dda2f1c3b8193721a7d0244645dfb50748d3)), closes [#13](https://github.com/fonoster/qcobro/issues/13) [#14](https://github.com/fonoster/qcobro/issues/14)

## [1.19.1](https://github.com/fonoster/qcobro/compare/v1.19.0...v1.19.1) (2026-07-13)

### Bug Fixes

- **common:** stop pg from clobbering list-users' SSL override ([#44](https://github.com/fonoster/qcobro/issues/44)) ([b5422dd](https://github.com/fonoster/qcobro/commit/b5422dd13233db4f8eec61348e34269d4bb3d9c4))

# [1.19.0](https://github.com/fonoster/qcobro/compare/v1.18.0...v1.19.0) (2026-07-13)

### Features

- **common:** add list-users admin CLI ([#43](https://github.com/fonoster/qcobro/issues/43)) ([56ddd07](https://github.com/fonoster/qcobro/commit/56ddd0768abe8201d2070febfb087c8fd0bb1b1c)), closes [#42](https://github.com/fonoster/qcobro/issues/42)

# [1.18.0](https://github.com/fonoster/qcobro/compare/v1.17.0...v1.18.0) (2026-07-13)

### Features

- **mcp:** add MCP server package for the QCobro API ([#38](https://github.com/fonoster/qcobro/issues/38)) ([baeeb10](https://github.com/fonoster/qcobro/commit/baeeb1029df4d02b49f5b4204500d0be8306391a)), closes [fonoster/qcobro#16](https://github.com/fonoster/qcobro/issues/16)

# [1.17.0](https://github.com/fonoster/qcobro/compare/v1.16.0...v1.17.0) (2026-07-13)

### Features

- **webapp:** add branding to auth pages, fix header/CTA inconsistencies ([#4](https://github.com/fonoster/qcobro/issues/4)) ([#40](https://github.com/fonoster/qcobro/issues/40)) ([d16ab63](https://github.com/fonoster/qcobro/commit/d16ab637c89340012012adae2f883d1e4ab18220))

# [1.16.0](https://github.com/fonoster/qcobro/compare/v1.15.0...v1.16.0) (2026-07-13)

### Features

- **portfolios:** show last-synced timestamp on the portfolio list ([#37](https://github.com/fonoster/qcobro/issues/37)) ([81f98e7](https://github.com/fonoster/qcobro/commit/81f98e76f8579be3d99f6adb02ce647d2f9a583a))

# [1.15.0](https://github.com/fonoster/qcobro/compare/v1.14.4...v1.15.0) (2026-07-13)

### Features

- **voice:** observe pre-recorded delivery in-process + gestión lifecycle ([#34](https://github.com/fonoster/qcobro/issues/34)) ([43a6496](https://github.com/fonoster/qcobro/commit/43a6496846064ed55e76027292c43920887596e9))

## [1.14.4](https://github.com/fonoster/qcobro/compare/v1.14.3...v1.14.4) (2026-07-12)

### Bug Fixes

- **webapp:** use input for Voz IA first message in reach-out modal ([#33](https://github.com/fonoster/qcobro/issues/33)) ([37e4aba](https://github.com/fonoster/qcobro/commit/37e4abaa8ae31522895301f87bab5aec0ad11695))

## [1.14.3](https://github.com/fonoster/qcobro/compare/v1.14.2...v1.14.3) (2026-07-12)

### Bug Fixes

- **apiserver:** bump @fonoster/sdk to 0.22.2 ([#32](https://github.com/fonoster/qcobro/issues/32)) ([f037257](https://github.com/fonoster/qcobro/commit/f0372574a737fb5949756ac9eb0bfe2692e673b1)), closes [fonoster/fonoster#864](https://github.com/fonoster/fonoster/issues/864) [#27](https://github.com/fonoster/qcobro/issues/27)
- **compose:** expose apiserver voice port 50061 ([#31](https://github.com/fonoster/qcobro/issues/31)) ([ef40dee](https://github.com/fonoster/qcobro/commit/ef40dee163172ab6cb559f7dceb92b05e63a81f9))

## [1.14.2](https://github.com/fonoster/qcobro/compare/v1.14.1...v1.14.2) (2026-07-12)

### Bug Fixes

- **billing:** sanitize provider errors before they reach the client, log the rest ([ddfff1a](https://github.com/fonoster/qcobro/commit/ddfff1ad534c36471e447508e3a6787600918592))
- **ci:** stop Release workflow from publishing orphaned tags ([1e92348](https://github.com/fonoster/qcobro/commit/1e92348967e0a3263ed4f83cb36e5d4383477397))

## [1.13.1](https://github.com/fonoster/qcobro/compare/v1.13.0...v1.13.1) (2026-07-12)

**Note:** Version bump only for package qcobro

# [1.13.0](https://github.com/fonoster/qcobro/compare/v1.12.4...v1.13.0) (2026-07-12)

### Features

- **api:** record engine flight-recorder events with retention pruning ([6e85346](https://github.com/fonoster/qcobro/commit/6e85346e650624d0558379f0f0bf72d2680c8ebf))
- **api:** sim clock/tick knobs, runner-driven recording, and apikey:create ([e0bf437](https://github.com/fonoster/qcobro/commit/e0bf43784d73312ca6d262ea54b1b94bc0aa359d))
- **api:** workspace-scoped engine-events endpoint and provider-event capture ([c5f6f61](https://github.com/fonoster/qcobro/commit/c5f6f61d6b73847a7a43b79ca1cc9c9cc721725a))
- **common:** engine flight-recorder contracts and deterministic scorecard judge ([72c3f88](https://github.com/fonoster/qcobro/commit/72c3f882425a5fcc66d32acc8aec0d1a23f8a201))
- **common:** engine-eval npx CLI for judging a deployment ([193f959](https://github.com/fonoster/qcobro/commit/193f959e520f9a3f13ca9d26effc0fb99cefbd8c))
- **deploy:** route gRPC to the pre-recorded VoiceServer ([#22](https://github.com/fonoster/qcobro/issues/22)) ([e78f9e1](https://github.com/fonoster/qcobro/commit/e78f9e1eac5c909533e3a4597a9fbe4f1e353462))

## [1.12.4](https://github.com/fonoster/qcobro/compare/v1.12.3...v1.12.4) (2026-07-10)

### Bug Fixes

- **api:** stop email-inbound webhook crashes (invalid promise dates + malformed cloak key) ([#21](https://github.com/fonoster/qcobro/issues/21)) ([a51a5b5](https://github.com/fonoster/qcobro/commit/a51a5b561fb130aebbf9bbd3591a390f502ac5fe))

## [1.12.3](https://github.com/fonoster/qcobro/compare/v1.12.2...v1.12.3) (2026-07-01)

### Bug Fixes

- **e2e:** stop payment-promises.spec.ts clicking the workspace switcher open ([bf8e423](https://github.com/fonoster/qcobro/commit/bf8e423d45a803cb093c0788c8e134ae1d79523d))
- **webapp:** use modal for adding WhatsApp sender numbers ([cffa04a](https://github.com/fonoster/qcobro/commit/cffa04aef6b9c7379cf88ccc62bc3c6e2de6ba7d))

## [1.12.2](https://github.com/fonoster/qcobro/compare/v1.12.1...v1.12.2) (2026-07-01)

### Bug Fixes

- **gestiones:** match EMAIL gestión detail's dedicated (not generic) insight ([36672a7](https://github.com/fonoster/qcobro/commit/36672a761faba24002f17eaeaf19f3e819ed85ff))

## [1.12.1](https://github.com/fonoster/qcobro/compare/v1.12.0...v1.12.1) (2026-07-01)

### Bug Fixes

- **whatsapp:** dispatch to the sender's Meta phone_number_id, not its internal id ([0956217](https://github.com/fonoster/qcobro/commit/0956217347eeeb83d18efe9080246ad98c75cdcf))

# [1.12.0](https://github.com/fonoster/qcobro/compare/v1.11.4...v1.12.0) (2026-07-01)

### Bug Fixes

- **deploy:** add --force-renewal to certbot SAN expansion ([a0c8b2a](https://github.com/fonoster/qcobro/commit/a0c8b2a0f95256c41a992ab27494595e61347b2e))

### Features

- **common:** add comparison and date Handlebars helpers for outreach templates ([fbb9ab8](https://github.com/fonoster/qcobro/commit/fbb9ab8dfbb408ce2d6b9fa176299d3b92600e0e))
- **common:** add multiply Handlebars helper, make renderTemplate error-safe ([4184035](https://github.com/fonoster/qcobro/commit/4184035593fbb968d6a5174d60056f54b7650d3f))
- **webapp:** add account metadata expander to portfolio account detail dialog ([d6fa278](https://github.com/fonoster/qcobro/commit/d6fa278f7155a256995443c3069ae57d1825ba4d))

# [1.11.0](https://github.com/fonoster/qcobro/compare/v1.10.0...v1.11.0) (2026-06-30)

### Bug Fixes

- **webapp:** proactive silent token refresh — no more mid-session logouts ([6288a0b](https://github.com/fonoster/qcobro/commit/6288a0b6b0730710bbb70811febc457c757e67fd))

### Features

- **ci:** publish @qcobro/sdk to npm on version tags ([0a6435b](https://github.com/fonoster/qcobro/commit/0a6435b06ed91b19094abe435f0654f9885d4175))
- **deploy:** add api.qcobro.com SAN to TLS cert (TLS_API_DOMAIN) ([b6636bd](https://github.com/fonoster/qcobro/commit/b6636bd46988df639479dc2f7f402c8d302b6ef9))
- **whatsapp:** inbound autopilot — reply, opt-out, payment promise (§7.3, §7.4, §9.4) ([ef37a91](https://github.com/fonoster/qcobro/commit/ef37a9109909cb9e86ff3a787b5af06ed199fd78))
- **whatsapp:** inbound event processing — opt-out suppression + quality-rating (§7.2, §9.3) ([974a9e3](https://github.com/fonoster/qcobro/commit/974a9e35d549e1baf6386ac6bcec40297c8ae703))
- **whatsapp:** web console — integrations page, agent modal, campaign sender, gestión thread ([7885031](https://github.com/fonoster/qcobro/commit/7885031a859d5dad9a4d6911181857e43f73f48e))
- **whatsapp:** wire engine tick, webhook handshake, and unit tests (§6.2, §7.1, §9.1–9.2) ([a46bb1f](https://github.com/fonoster/qcobro/commit/a46bb1fd0f786e5856281da48d07f2f3249081e7))

# [1.10.0](https://github.com/fonoster/qcobro/compare/v1.9.0...v1.10.0) (2026-06-30)

### Features

- **site:** add brand kit page with mobile nav hamburger menu ([ff4d0c6](https://github.com/fonoster/qcobro/commit/ff4d0c6a8e25e096e1049e37e39eb84ef45f3c21))
- **webapp:** agent edit modal, table actions right-aligned, docs realistic IDs ([38a5031](https://github.com/fonoster/qcobro/commit/38a5031011c17a968d7eb762367054b4d8d2d21e))
- **whatsapp:** add WhatsApp channel server foundation (§2–§6.1) ([51211f3](https://github.com/fonoster/qcobro/commit/51211f3b8af1cd7fb45e0b2ded40262915606548)), closes [#5](https://github.com/fonoster/qcobro/issues/5)

# [1.9.0](https://github.com/fonoster/qcobro/compare/v1.8.0...v1.9.0) (2026-06-29)

### Bug Fixes

- **api:** stop resending Voz IA system prompt as call metadata ([0d66d18](https://github.com/fonoster/qcobro/commit/0d66d18b34d0f353f02d96599d8784f0f372a547))

### Features

- **common:** add isDue outreach variable and document template variables ([ed7a511](https://github.com/fonoster/qcobro/commit/ed7a51161b758d2337055028f7adf52f22f7ae56))

# [1.8.0](https://github.com/fonoster/qcobro/compare/v1.7.0...v1.8.0) (2026-06-29)

### Features

- **docs:** add website and dashboard links to docs navbar ([a80c6c4](https://github.com/fonoster/qcobro/commit/a80c6c45acb4be11000febfe4c603f88c0c1cb9b))
- **webapp:** surface copyable workspace accessKeyId on cards and dashboard ([7cc52a8](https://github.com/fonoster/qcobro/commit/7cc52a863b0b9ac50350ef4908f534b6497c5a18))

# [1.7.0](https://github.com/fonoster/qcobro/compare/v1.6.0...v1.7.0) (2026-06-28)

### Features

- **sdk:** default endpoint to https://api.qcobro.com ([c31c422](https://github.com/fonoster/qcobro/commit/c31c422e630eaac91dafe17a6f3527d58ff271d0))

# [1.6.0](https://github.com/fonoster/qcobro/compare/v1.5.6...v1.6.0) (2026-06-28)

### Features

- **site:** launch marketing website v2 ([#8](https://github.com/fonoster/qcobro/issues/8)) ([2ef9753](https://github.com/fonoster/qcobro/commit/2ef975347d030b7f2cfe1b7683474732cd252590))
- **webapp:** account menu on workspaces hub + account-level profile ([#10](https://github.com/fonoster/qcobro/issues/10)) ([14cb064](https://github.com/fonoster/qcobro/commit/14cb064cf2746cf20f782aefa67c387faf74085c)), closes [#9](https://github.com/fonoster/qcobro/issues/9)

## [1.5.6](https://github.com/fonoster/qcobro/compare/v1.5.5...v1.5.6) (2026-06-28)

### Bug Fixes

- **e2e:** disable contactLogAuth in CI config; drop unreliable image cache ([8982ca6](https://github.com/fonoster/qcobro/commit/8982ca62099d1293333f5e46ed0c3762a793b6f4))
- **webapp:** show the per-channel insight for email too; enable gestiones-channels ([f2756b3](https://github.com/fonoster/qcobro/commit/f2756b378cf4f0ac6f5d754cf52e4649c9c2b633))

## [1.5.5](https://github.com/fonoster/qcobro/compare/v1.5.4...v1.5.5) (2026-06-28)

### Bug Fixes

- **e2e:** reload after out-of-band seeding; enable ai-insights + payment-promises ([dea9312](https://github.com/fonoster/qcobro/commit/dea931268316530a5fcff6e7094e1d0a8852d570))
- **webapp:** staleTime 0 so navigating refetches lists ([b559e1e](https://github.com/fonoster/qcobro/commit/b559e1ecc53879f1477c54ff03bc326f8c9718bb))

## [1.5.4](https://github.com/fonoster/qcobro/compare/v1.5.3...v1.5.4) (2026-06-28)

### Bug Fixes

- **e2e:** supply fonoster voices in CI config; enable campaigns + console specs ([2ff90ab](https://github.com/fonoster/qcobro/commit/2ff90aba4da71f7e6d902aacff753ea5a9411950))

## [1.5.3](https://github.com/fonoster/qcobro/compare/v1.5.2...v1.5.3) (2026-06-28)

### Bug Fixes

- **release:** remove duplicate v prefix and update identity smtp to Resend ([e3b08ac](https://github.com/fonoster/qcobro/commit/e3b08aca8b98b7d779354040524be794f89d272a))
- **webapp:** refresh workspaces.list after creating a workspace ([57f750a](https://github.com/fonoster/qcobro/commit/57f750afd10fcc3729c96f83546c9778e122d0a7))

## [1.5.2](https://github.com/fonoster/qcobro/compare/v1.5.1...v1.5.2) (2026-06-28)

### Bug Fixes

- **apiserver:** prisma.mjs reads config from config/qcobro.json ([3299872](https://github.com/fonoster/qcobro/commit/32998725c72dbbefcbfdf366d17770ea7f033f43))
- **apiserver:** prisma.mjs reads config from config/qcobro.json ([60fb33d](https://github.com/fonoster/qcobro/commit/60fb33def6cf0d158f462958c7444a310232a729))

# [1.5.0](https://github.com/fonoster/qcobro/compare/v1.4.1...v1.5.0) (2026-06-28)

### Features

- **profile-language:** per-user language preference + i18n hygiene sweep ([dbddb9c](https://github.com/fonoster/qcobro/commit/dbddb9c7915103afc339ec9d695b27c97d7634ce))

# [1.4.0](https://github.com/fonoster/qcobro/compare/v1.3.2...v1.4.0) (2026-06-28)

### Features

- **workspace-settings:** collect currency + timezone at workspace creation ([682ae8f](https://github.com/fonoster/qcobro/commit/682ae8f5fcf2045564c0dd5ac0e8f38fa736ed4a))

## [1.3.2](https://github.com/fonoster/qcobro/compare/v1.3.1...v1.3.2) (2026-06-28)

**Note:** Version bump only for package qcobro

## [1.3.1](https://github.com/fonoster/qcobro/compare/v1.3.0...v1.3.1) (2026-06-28)

### Bug Fixes

- **timezone:** contact-log REST uses workspace tz; default is a constant ([1b86419](https://github.com/fonoster/qcobro/commit/1b86419fc98722d0c1174ce9f1bdf19848b35dd5))

# [1.3.0](https://github.com/fonoster/qcobro/compare/v1.2.3...v1.3.0) (2026-06-28)

### Features

- **webapp:** live dashboard KPIs + contact rate; hide WhatsApp; drop dead-ends ([6bdd06d](https://github.com/fonoster/qcobro/commit/6bdd06d61aa0963507e232f1b612d322e866e5b6))
- **workspace-settings:** per-workspace currency + timezone (off Identity) ([c1516a3](https://github.com/fonoster/qcobro/commit/c1516a3d306e2b2a906d9ae476fb27f23887d5ae))

## [1.2.3](https://github.com/fonoster/qcobro/compare/v1.2.2...v1.2.3) (2026-06-28)

### Bug Fixes

- **webapp:** create-workspace region defaults to NYC01, close button cursor ([9196f48](https://github.com/fonoster/qcobro/commit/9196f487fb98d76670eef424ac2fa77344ec0e71))

## [1.2.1](https://github.com/fonoster/qcobro/compare/v1.2.0...v1.2.1) (2026-06-28)

### Bug Fixes

- **deploy:** fix identity key permissions at container startup ([9715bd1](https://github.com/fonoster/qcobro/commit/9715bd13ca1d355562a84c0a2e408413571bf12f))

# [1.2.0](https://github.com/fonoster/qcobro/compare/v1.1.4...v1.2.0) (2026-06-28)

### Features

- **payment-promises:** outcomes + PaymentPromise worklist, agent-based outreach ([6c620f8](https://github.com/fonoster/qcobro/commit/6c620f8a80c65a7178b0716b825a7d4ebb4077f7))

## [1.1.4](https://github.com/fonoster/qcobro/compare/v1.1.3...v1.1.4) (2026-06-28)

### Bug Fixes

- **webapp:** update PaymentPromises page content after rename ([89c5e44](https://github.com/fonoster/qcobro/commit/89c5e44edb318a3ccb0a299d913cc947de1bc1b5))

## [1.1.3](https://github.com/fonoster/qcobro/compare/v1.1.2...v1.1.3) (2026-06-28)

### Bug Fixes

- **docker:** add common/package.json to image and fix JSON import for Node 22 ([da4a0aa](https://github.com/fonoster/qcobro/commit/da4a0aa5301eccfcd36cffa7b6dada1b13951446))

## [1.1.2](https://github.com/fonoster/qcobro/compare/v1.1.1...v1.1.2) (2026-06-28)

### Bug Fixes

- **webapp:** update App.tsx import after Objetivos → PaymentPromises rename ([78644ec](https://github.com/fonoster/qcobro/commit/78644ecd8f45364c0e8ebcaf3fe80cd3acd9f5c9))

## [1.1.1](https://github.com/fonoster/qcobro/compare/v1.1.0...v1.1.1) (2026-06-28)

### Bug Fixes

- **docker:** copy prisma.mjs into image and run migrations from apiserver dir ([d7898fe](https://github.com/fonoster/qcobro/commit/d7898fe74b3749fc3bbc79ae50c748a778005539))

# 1.1.0 (2026-06-28)

### Bug Fixes

- adapt to Prisma 7.8, fix adapter API, add initial migration ([4453022](https://github.com/fonoster/qcobro/commit/44530226095aa56037ac258dcaa26a7b98e370ea))
- add @vitejs/plugin-react and upgrade vite to v8 in webapp ([9fa8eff](https://github.com/fonoster/qcobro/commit/9fa8eff62b5eae6516ba55e773e00599e413dfd5))
- **apiserver:** send reply_to as array to satisfy Resend API validation ([14691e8](https://github.com/fonoster/qcobro/commit/14691e8b8c2896089b15fd4cdb0df9575e483667))
- build common and agents before starting dev server ([658d1e9](https://github.com/fonoster/qcobro/commit/658d1e990066592486dcdcf61f21e9707bd0f357))
- **build:** tolerate missing qcobro.json; fix Docker image build ([994d0a2](https://github.com/fonoster/qcobro/commit/994d0a205334cce93373027127930023e2305460))
- **campaigns-engine:** log the reason a dispatch fails ([f00d800](https://github.com/fonoster/qcobro/commit/f00d80098dfc13c92db67a736373de87d3bb393f))
- **channel-dispatch:** allow empty firstMessage for VOICE_AI; non-destructive engine test ([71e17a6](https://github.com/fonoster/qcobro/commit/71e17a6a32d8353e9d428e5763e937408df066df))
- **channel-dispatch:** pre-recorded voice has no firstMessage either ([ebc8e90](https://github.com/fonoster/qcobro/commit/ebc8e9049b765388e8e0e7505dccef22d4dde875))
- **ci:** build before typecheck so cross-project refs resolve ([e010956](https://github.com/fonoster/qcobro/commit/e010956f49bc451cba6e79e7c7a3ee38bb113e7f))
- **ci:** exclude .github, openspec, site from Docker build context ([42bd50a](https://github.com/fonoster/qcobro/commit/42bd50aed7bf0ece5dd0080627f3c832c670314b))
- **ci:** generate Prisma client before build ([fda7dd5](https://github.com/fonoster/qcobro/commit/fda7dd52571f00375368bb2f5f63184e20cf2c6d))
- **ci:** provide CI qcobro.json and fix docker tag output ([b7403f6](https://github.com/fonoster/qcobro/commit/b7403f69cd9340ff9d831227560b6ead73a264b1))
- **ci:** simplify CI; rebuild e2e around compose.dev.yaml ([a4f2cd2](https://github.com/fonoster/qcobro/commit/a4f2cd2af8384328711b780d7eab099e6df35585))
- **compose:** re-add SMS-fix volume mount lost in db consolidation ([5d7f56b](https://github.com/fonoster/qcobro/commit/5d7f56bc190bc85695bb14d39b559d33ce0d9fca))
- **compose:** restore SMS-fix volume mount dropped from previous commit ([c48929e](https://github.com/fonoster/qcobro/commit/c48929e08174f3cea1b9d50ca499ff2d88e98686))
- **console:** match dashboard recent-gestión icons to the agent channel ([45dd383](https://github.com/fonoster/qcobro/commit/45dd383b17d1334289cd2601084e0fd3cdeaed6e))
- **console:** show profile name in nav-bar user menu ([af24633](https://github.com/fonoster/qcobro/commit/af246335cd2db9aaf88e7bd7ea6869a06f4174c7))
- **deps:** dedupe @grpc/grpc-js to a single copy ([095bf48](https://github.com/fonoster/qcobro/commit/095bf481f1d91fa3ece333539ee84df45bf9c44d))
- **deps:** reconcile lockfile for grpc-js dedupe (npm ci consistent) ([86107d3](https://github.com/fonoster/qcobro/commit/86107d3cdd9bad6f3987e3b296e661d59d343754))
- **dev:** auto-create the identity database; stop seed masking real errors ([562ff31](https://github.com/fonoster/qcobro/commit/562ff311a5a9292cb7cf92a3ab320ffd4cb90901))
- **e2e:** correct invite-acceptance test selectors and route ([682cfbd](https://github.com/fonoster/qcobro/commit/682cfbde8e8045f597bdd5e2ad13732e362c6f4a))
- **email:** hydrate inbound body from received-emails api; strip quoted history ([ddcbdb1](https://github.com/fonoster/qcobro/commit/ddcbdb170953cb9428d92a0cc385d5b83eb43cfd))
- **voice:** provision AUTOPILOT apps with required conversation settings ([c92a8aa](https://github.com/fonoster/qcobro/commit/c92a8aa52c30e2c8f3f78145dec17a99b72282cd))
- **webapp:** drop unused fromName/fromEmail from EMAIL agent form; add Resend status badge ([625c3c8](https://github.com/fonoster/qcobro/commit/625c3c8300d275f9f1982353bdf87112a9f03fa2))
- **webapp:** keep the sidebar fixed; only the content scrolls ([3413b87](https://github.com/fonoster/qcobro/commit/3413b87eb95b4b4c64901ab28b474dbcb773d1c0))
- **webapp:** remove Saldo nav item and member status dots ([afdc87e](https://github.com/fonoster/qcobro/commit/afdc87ef27441f77db43d60d4dc6bc02a987c8f6))
- **webapp:** resolve unknown ReactNode type error in GestionDetail email header ([2089419](https://github.com/fonoster/qcobro/commit/2089419be128afd0a025a9a0147bff47be62ef3c))
- **webapp:** surface email systemPrompt on detail page, fix dialog scroll and user menu z-index ([83b9945](https://github.com/fonoster/qcobro/commit/83b99451660cb1cdf0b14156bac63450366850f6))
- **workspaces:** wire invite acceptance to Identity HTTP bridge ([5b9fc40](https://github.com/fonoster/qcobro/commit/5b9fc40c57cd8d692d2711c1483bbd158e01aa54))

### Features

- add functional demo ([7880f74](https://github.com/fonoster/qcobro/commit/7880f74862ddb6bd49c13cb2a07b8ec8c51d0280))
- add OpenGraph banner to site ([399e626](https://github.com/fonoster/qcobro/commit/399e626e2cd87e17bb5cd483ff6a71c1c70c1d47))
- add pricing section to marketing site ([db27adf](https://github.com/fonoster/qcobro/commit/db27adf2295abfa988c11394deab403d51b5f134))
- add the favicon to the site ([39a821b](https://github.com/fonoster/qcobro/commit/39a821bfc225470426d2198a31918c33f6863733))
- **agent-templates:** per-channel agents, voices-from-config, Fonoster Voz IA sync ([6a8065d](https://github.com/fonoster/qcobro/commit/6a8065d27f8954aa5c5faf7ab34553dccefda5fc))
- **ai-insights:** transcript-based AI analysis + Voz IA wiring ([4ed7d2e](https://github.com/fonoster/qcobro/commit/4ed7d2e0faf2af9d8ff7966c687c346183b05184))
- **api-keys:** workspace API key management ([30dd25d](https://github.com/fonoster/qcobro/commit/30dd25d52e1083afb66c7bd323b10d0ac193425a))
- **api,webapp:** delete-workspace — ownerProcedure and WorkspaceSettings UI ([2542443](https://github.com/fonoster/qcobro/commit/2542443d6cdf4c9a6b2587e3380de9ea3e9f8263))
- **api,webapp:** profile-management — profile router and Profile page ([5850ec6](https://github.com/fonoster/qcobro/commit/5850ec6e777a987c559f6ab94a15725bc998820f))
- **api:** add contact-verification and OAuth auth procedures ([b6b70c3](https://github.com/fonoster/qcobro/commit/b6b70c35dd8063ccbdc6e429ded21aa96154928d))
- **api:** complete auth-and-workspaces change — password reset, resend invite, accept-invite UI ([09c557b](https://github.com/fonoster/qcobro/commit/09c557b00dfee7de725e45cfc5f6e5f61e91f44d))
- **apiserver:** add auth router (signup, login, refresh, logout) ([9fd50e0](https://github.com/fonoster/qcobro/commit/9fd50e0a32c92ca6bcdf0c053f7050f16921b42b))
- **apiserver:** add email:smoke script for Resend outbound + inbound smoke test ([528ed56](https://github.com/fonoster/qcobro/commit/528ed56079ddec540c99e7be17d5d1d4b7a9e7d6))
- **apiserver:** add Identity gRPC client and wire it into context (Group 2) ([4ea93a3](https://github.com/fonoster/qcobro/commit/4ea93a3839e567ac23525922a71406473c4fb29d))
- **apiserver:** add workspace create/list/get (Group 5 core) ([99de39c](https://github.com/fonoster/qcobro/commit/99de39c29c692fd2760053c3bb7f196e11c1a05b))
- **apiserver:** verify access tokens and add authz procedures (Group 4) ([2353b9c](https://github.com/fonoster/qcobro/commit/2353b9cbf5a0fcd018655fe7f4861acbe87a4b73))
- **campaigns-engine:** channel emulators for simulation (group 4) ([1b98466](https://github.com/fonoster/qcobro/commit/1b98466d457e030cab2ce94e17c9aea3cd86df8d))
- **campaigns-engine:** engine orchestration + at-most-once proof (groups 5/6/8) ([de7d519](https://github.com/fonoster/qcobro/commit/de7d51947855ce131e87a8ad6dffed20567118fe))
- **campaigns-engine:** propose change + config/contracts (group 1) ([6ffd70d](https://github.com/fonoster/qcobro/commit/6ffd70df34cf0a3f33060243eadb1b7460e440eb))
- **campaigns-engine:** provider-ref correlation + objective uniqueness (group 2) ([b3da45b](https://github.com/fonoster/qcobro/commit/b3da45bc97fd4a2b6a534edb2cef6d8081bea52b))
- **campaigns-engine:** split createContactLog into reserve + record (group 3) ([6f812c9](https://github.com/fonoster/qcobro/commit/6f812c9c0ad3e66e3818fbd8e23ae45a1e1255f7))
- **campaigns-engine:** window gate, eligibility funnel, pacing buckets (group 5, pure) ([374093c](https://github.com/fonoster/qcobro/commit/374093c8cf5a28604d28e7b37b5866b4d11dde8c))
- **campaigns-engine:** wiring + cleanup (groups 7/9) ([828056d](https://github.com/fonoster/qcobro/commit/828056d091f419bafc5d675a6f0bd92e67bf9eb9))
- **campaigns:** campaigns-core — lifecycle, days-of-week, edit modal, specs synced ([d1e75cd](https://github.com/fonoster/qcobro/commit/d1e75cd9e065a1556811ee0abf94c4e2ab569e20))
- **campaigns:** checkpoint campaigns-core WIP before refinement ([2b3e339](https://github.com/fonoster/qcobro/commit/2b3e339913ab4de37152ed04e5aaf0d90fb247c4))
- **channel-dispatch:** outreach trigger layer (Fonoster voice + Twilio SMS) ([56a4b9e](https://github.com/fonoster/qcobro/commit/56a4b9e4c7c9267f0bfbad42b4b37fff74b6b8fb))
- **common:** add validated-function utilities and conventions guide ([a60bab9](https://github.com/fonoster/qcobro/commit/a60bab99affd9290602512e5921632c4a1f9f70f))
- **console:** config-driven announcement banner; flag unimplemented data ([01d8977](https://github.com/fonoster/qcobro/commit/01d89775fa547766521c5be5c15ba429bf5a655c))
- **console:** refinement + cleanup pass ([78dc3e5](https://github.com/fonoster/qcobro/commit/78dc3e58f2a4eaede4bf10a9d2a551b3c426d9ee))
- **console:** show real cartera and member counts in workspace picker ([ef4ab5c](https://github.com/fonoster/qcobro/commit/ef4ab5cae40ce81fad1292ed313c840e39fa7a6e))
- **console:** show relative "time ago" dates in Gestiones list ([4bafc99](https://github.com/fonoster/qcobro/commit/4bafc993c647673566150176225ad7bc0d99c4bd))
- **email-channel:** inbound autopilot — webhook, decision loop, reply cap ([67b6a85](https://github.com/fonoster/qcobro/commit/67b6a8515e75f8ca178293755bffa540a2a3d139))
- **email-channel:** outbound email + engine integration (Resend) ([391d3d0](https://github.com/fonoster/qcobro/commit/391d3d0caf3440d4f41568d0c48ec37c7ec76d36))
- **email-channel:** spec + contracts for bidirectional email (Resend autopilot) ([6c2461c](https://github.com/fonoster/qcobro/commit/6c2461ced535cc1b1eb4a7f9eb2a3dcd989dbbe5))
- **email-channel:** webapp — autopilot config + gestión email thread ([41e3041](https://github.com/fonoster/qcobro/commit/41e304128863339ff23bb965f5574e0f1dbac24e))
- **email:** bidirectional email channel end-to-end ([b49a442](https://github.com/fonoster/qcobro/commit/b49a442104841023f3507a6c33cf85dfe689bf12))
- **gestiones:** add voz IA channel webhook and rich detail panel ([824671f](https://github.com/fonoster/qcobro/commit/824671f0da22dcc9ec16a610618925f96e28d2c8))
- **gestiones:** channel-aware detail panel + refined list ([063d337](https://github.com/fonoster/qcobro/commit/063d3379eabd431b95035772ff523816f87a8398))
- identity now from the published fonoster identity mod ([9a6eaea](https://github.com/fonoster/qcobro/commit/9a6eaeaed20f51ea7a4846fe116735aeecdcc6e5))
- **identity:** add slim Fonoster Identity gRPC service (Group 1) ([7760164](https://github.com/fonoster/qcobro/commit/7760164ac4417d1ed6785e6da082899b6846e096))
- **infra:** add Dockerfile, Envoy TLS config, and DigitalOcean deploy guide ([c37d9ce](https://github.com/fonoster/qcobro/commit/c37d9ce00bdf38ebbba82f98f9209497eefcd206))
- **insight:** generate AI analysis for EMAIL gestiones from reply threads ([2d45dc3](https://github.com/fonoster/qcobro/commit/2d45dc3353d2923eaefba8ff4a80fbc4dd087053))
- **manual-outreach:** carteras reach-out modal + campaign-derived dispatch ([367db2d](https://github.com/fonoster/qcobro/commit/367db2d370c893317042b76239acb7d39c3e69f7))
- **portfolios:** portfolio management, status enums, currency, and row actions ([6b6bac9](https://github.com/fonoster/qcobro/commit/6b6bac914d85f5140da0abfaa84bd682686364e3))
- scaffold Qcobro app monorepo ([d5a7507](https://github.com/fonoster/qcobro/commit/d5a7507016d27cc2f76ece0c6aaeff33186d8da0))
- scaffold spec-driven monorepo foundation ([1a17d89](https://github.com/fonoster/qcobro/commit/1a17d89dffe686032caafe1c09be50053286e48b))
- **sdk:** add @qcobro/sdk with portfolios, API-key auth, and auto-refresh ([324405e](https://github.com/fonoster/qcobro/commit/324405e9922bf70ccd57088122098c6c2d8de2e7))
- **seed:** engine showcase covering every decision; sim shows names ([3e7056c](https://github.com/fonoster/qcobro/commit/3e7056ce04313458b948814398bbc227c0bf1b62))
- **voice:** embedded Fonoster VoiceServer for pre-recorded (external) agents ([00e581e](https://github.com/fonoster/qcobro/commit/00e581e78c503509ad7af4cade0b29b226a78a60))
- **voice:** make pre-recorded audio permanent and spec the events-hook ([8b03fdb](https://github.com/fonoster/qcobro/commit/8b03fdbbbd84cc4233578ae94e37a9a364171584))
- **voice:** pre-recorded via shared external app ref + Say playback ([e156292](https://github.com/fonoster/qcobro/commit/e15629223914a1141025a1804aa184222c3f244e))
- **webapp:** add auth console UI (Group 6) ([718e04f](https://github.com/fonoster/qcobro/commit/718e04f483ab618c83daa74bfe8eefa9ed49a81e))
- **webapp:** add cartera and member count meta to workspace cards ([30be789](https://github.com/fonoster/qcobro/commit/30be789a0d90fa021bbbec34941eaee65eea9207))
- **webapp:** adopt Table V2 with selection, status pills, and i18n chrome ([d180cb2](https://github.com/fonoster/qcobro/commit/d180cb2ba88d149b9b637cfac683c29d5abc4e24))
- **webapp:** contact-verification screen ([a111a3b](https://github.com/fonoster/qcobro/commit/a111a3b86b0385fe203e4afcedad012bbda280bb))
- **webapp:** implement Pencil UI — login brand panel, workspace picker, sidebar redesign ([e34ef12](https://github.com/fonoster/qcobro/commit/e34ef123b68941a007304316f3c0135f50a69cbd))
- **webapp:** member-management actions UI ([4600361](https://github.com/fonoster/qcobro/commit/4600361a1410f23f1aeb0ef9a0d5a31412aa1798))
- **workspaces:** rename + console navigation (workspace-management) ([46acf86](https://github.com/fonoster/qcobro/commit/46acf86d32a09d3cf4474818f4950e35776bef01))
