# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [6.5.0](https://github.com/fonoster/qcobro/compare/v6.4.2...v6.5.0) (2027-01-01)

### Features

- **apiserver:** send SMS with a restricted Twilio API key ([#317](https://github.com/fonoster/qcobro/issues/317)) ([3fdd10e](https://github.com/fonoster/qcobro/commit/3fdd10ecf48a592289f7afd8df925ea75c1f3477))

# [6.4.0](https://github.com/fonoster/qcobro/compare/v6.3.0...v6.4.0) (2026-12-19)

### Features

- **apiserver:** add an ops metrics endpoint and a menu bar widget ([#308](https://github.com/fonoster/qcobro/issues/308)) ([768b083](https://github.com/fonoster/qcobro/commit/768b0837fd0f9acc7209e0a5f7a7c4947b1dc900))

# [6.0.0](https://github.com/fonoster/qcobro/compare/v5.0.0...v6.0.0) (2026-12-18)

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

# [4.5.0](https://github.com/fonoster/qcobro/compare/v4.4.1...v4.5.0) (2026-12-18)

### Features

- **portfolios:** track the principal each account still owes ([#282](https://github.com/fonoster/qcobro/issues/282)) ([3714ec5](https://github.com/fonoster/qcobro/commit/3714ec55e04e4ad1bda80d622587df17aa01789c)), closes [#277](https://github.com/fonoster/qcobro/issues/277)

# [4.4.0](https://github.com/fonoster/qcobro/compare/v4.3.1...v4.4.0) (2026-12-15)

### Features

- **console:** find, edit or remove one account in a portfolio ([#275](https://github.com/fonoster/qcobro/issues/275)) ([06632f3](https://github.com/fonoster/qcobro/commit/06632f347d0dea0d0e388fee11c4e16ee2c83b77))

## [4.3.1](https://github.com/fonoster/qcobro/compare/v4.3.0...v4.3.1) (2026-12-15)

### Bug Fixes

- **voice:** speak pre-recorded calls in the template's voice ([#273](https://github.com/fonoster/qcobro/issues/273)) ([22e350a](https://github.com/fonoster/qcobro/commit/22e350a6d7f3db74ba14c0acd468471632f07d25))

# [4.3.0](https://github.com/fonoster/qcobro/compare/v4.2.1...v4.3.0) (2026-12-11)

### Features

- **voice:** hang up Voz IA calls on a detected machine ([#269](https://github.com/fonoster/qcobro/issues/269)) ([d56d883](https://github.com/fonoster/qcobro/commit/d56d88320ceae9e298be13db0aad456a5c2cd6b3))

## [4.1.4](https://github.com/fonoster/qcobro/compare/v4.1.3...v4.1.4) (2026-11-19)

**Note:** Version bump only for package @qcobro/common

## [4.1.3](https://github.com/fonoster/qcobro/compare/v4.1.2...v4.1.3) (2026-11-18)

### Bug Fixes

- **release:** publish the npm packages with trusted publishing ([#231](https://github.com/fonoster/qcobro/issues/231)) ([72c0ccb](https://github.com/fonoster/qcobro/commit/72c0ccb2eaa3584feabb324e23c2c9a2737ab11e))

## [4.1.2](https://github.com/fonoster/qcobro/compare/v4.1.1...v4.1.2) (2026-11-18)

### Bug Fixes

- **voice:** default Voz IA to a catalog model and drop the dead recording name ([#230](https://github.com/fonoster/qcobro/issues/230)) ([1b56a2f](https://github.com/fonoster/qcobro/commit/1b56a2f8654dfa93d1ed7ed3aab29941b4e16c54))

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

# [3.1.0](https://github.com/fonoster/qcobro/compare/v3.0.0...v3.1.0) (2026-11-18)

### Features

- **console:** show Recuperado by period on Inicio and Carteras ([#219](https://github.com/fonoster/qcobro/issues/219)) ([5daabaf](https://github.com/fonoster/qcobro/commit/5daabaf1317c104c7cd4c374279d682785ffbc10)), closes [#209](https://github.com/fonoster/qcobro/issues/209) [#209](https://github.com/fonoster/qcobro/issues/209) [#209](https://github.com/fonoster/qcobro/issues/209)

# [3.0.0](https://github.com/fonoster/qcobro/compare/v2.2.0...v3.0.0) (2026-11-18)

- fix(voice)!: sync Voz IA templates as Fonoster 0.63 session agents (#217) ([3f6a8ae](https://github.com/fonoster/qcobro/commit/3f6a8ae11b36a0198f32e7623b72a52e06e33955)), closes [#217](https://github.com/fonoster/qcobro/issues/217) [#204](https://github.com/fonoster/qcobro/issues/204)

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

### Features

- **api:** record recoveries and exit reasons from the portfolio sync ([#213](https://github.com/fonoster/qcobro/issues/213)) ([e8f385a](https://github.com/fonoster/qcobro/commit/e8f385aa6ab03fae6f32964fcbc0f69517d1c656)), closes [#206](https://github.com/fonoster/qcobro/issues/206)

# [2.0.0](https://github.com/fonoster/qcobro/compare/v1.52.2...v2.0.0) (2026-11-18)

- fix(voice)!: receive call results from Fonoster's signed workspace webhooks (#212) ([8be08c7](https://github.com/fonoster/qcobro/commit/8be08c704580ad77466f423188335649834f3113)), closes [#212](https://github.com/fonoster/qcobro/issues/212) [#203](https://github.com/fonoster/qcobro/issues/203)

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

## [1.52.1](https://github.com/fonoster/qcobro/compare/v1.52.0...v1.52.1) (2026-09-18)

### Bug Fixes

- **common:** accept an empty rows batch in REPLACE sync mode ([#191](https://github.com/fonoster/qcobro/issues/191)) ([9435470](https://github.com/fonoster/qcobro/commit/9435470f2d26d1652dd4414eb949499716290d94))

# [1.52.0](https://github.com/fonoster/qcobro/compare/v1.51.0...v1.52.0) (2026-09-18)

### Features

- Voz IA barge-in, es-419 default and multilingual language option ([#190](https://github.com/fonoster/qcobro/issues/190)) ([1f66879](https://github.com/fonoster/qcobro/commit/1f668791ebc18fcafdf832cd7299035e95e79a59))

# [1.49.0](https://github.com/fonoster/qcobro/compare/v1.48.2...v1.49.0) (2026-09-12)

### Features

- **voice:** activate Fonoster answering-machine detection (AMD) ([#181](https://github.com/fonoster/qcobro/issues/181)) ([cca6c1d](https://github.com/fonoster/qcobro/commit/cca6c1d1ee0524b1a9c2d1a5e8ae3b4fcf3b16ae)), closes [#893](https://github.com/fonoster/qcobro/issues/893) [#893](https://github.com/fonoster/qcobro/issues/893) [#893](https://github.com/fonoster/qcobro/issues/893) [#83](https://github.com/fonoster/qcobro/issues/83) [fonoster/fonoster#893](https://github.com/fonoster/fonoster/issues/893) [#893](https://github.com/fonoster/qcobro/issues/893) [fonoster/fonoster#897](https://github.com/fonoster/fonoster/issues/897)

# [1.48.0](https://github.com/fonoster/qcobro/compare/v1.47.0...v1.48.0) (2026-09-11)

### Features

- **api:** show the autopilot the message it sent ([#128](https://github.com/fonoster/qcobro/issues/128)) ([#176](https://github.com/fonoster/qcobro/issues/176)) ([f98c8bd](https://github.com/fonoster/qcobro/commit/f98c8bde8ebb9681acaaad5ec383b7b0e67dce3a))

# [1.47.0](https://github.com/fonoster/qcobro/compare/v1.46.1...v1.47.0) (2026-09-11)

### Features

- **webapp:** show what an SMS template will cost to send ([#148](https://github.com/fonoster/qcobro/issues/148)) ([#177](https://github.com/fonoster/qcobro/issues/177)) ([83d0a10](https://github.com/fonoster/qcobro/commit/83d0a1044febbeab2728d18e1cf29469bd443372))

## [1.46.1](https://github.com/fonoster/qcobro/compare/v1.46.0...v1.46.1) (2026-09-10)

### Bug Fixes

- **common:** allow null aiDebtReason (and siblings) in gestionInsightSchema ([#172](https://github.com/fonoster/qcobro/issues/172)) ([889893a](https://github.com/fonoster/qcobro/commit/889893ab20daa31b22cb33830920738372d55b43)), closes [#168](https://github.com/fonoster/qcobro/issues/168)

# [1.46.0](https://github.com/fonoster/qcobro/compare/v1.45.2...v1.46.0) (2026-09-10)

### Features

- **agent-templates:** per-template Voz IA idle options ([#169](https://github.com/fonoster/qcobro/issues/169)) ([dafd1da](https://github.com/fonoster/qcobro/commit/dafd1da0055865830d2000ba28ff117ab3b352c5)), closes [#165](https://github.com/fonoster/qcobro/issues/165) [#165](https://github.com/fonoster/qcobro/issues/165)

# [1.45.0](https://github.com/fonoster/qcobro/compare/v1.44.0...v1.45.0) (2026-09-10)

### Features

- **evals:** warmer, more conversational Voz IA mora 8-30 agent ([#167](https://github.com/fonoster/qcobro/issues/167)) ([2f694aa](https://github.com/fonoster/qcobro/commit/2f694aabc80192264cc6e6a5fb02b28950cf2a18))

# [1.44.0](https://github.com/fonoster/qcobro/compare/v1.43.0...v1.44.0) (2026-09-10)

### Features

- **apiserver:** pass account context as Voz IA call metadata ([#166](https://github.com/fonoster/qcobro/issues/166)) ([bf6c30f](https://github.com/fonoster/qcobro/commit/bf6c30fa32571b3f880d3be8c60af0c2f4bcd88e))

# [1.43.0](https://github.com/fonoster/qcobro/compare/v1.42.2...v1.43.0) (2026-09-10)

### Features

- dark mode for the operator console ([#163](https://github.com/fonoster/qcobro/issues/163)) ([1a45cb7](https://github.com/fonoster/qcobro/commit/1a45cb7e1b11fb9e1430fb0e5ef851e174f094ea))

## [1.40.1](https://github.com/fonoster/qcobro/compare/v1.40.0...v1.40.1) (2026-09-09)

### Bug Fixes

- **webapp:** play the real call recording on pre-recorded gestiones, and remove TTS playback ([#154](https://github.com/fonoster/qcobro/issues/154)) ([ef4d451](https://github.com/fonoster/qcobro/commit/ef4d451a7f7b050a68e75dd4c1f19d33d9b85ea8))

## [1.39.3](https://github.com/fonoster/qcobro/compare/v1.39.2...v1.39.3) (2026-09-08)

### Bug Fixes

- **voice:** classify voice failures from the call record, and rename the contact-log axes to English ([#151](https://github.com/fonoster/qcobro/issues/151)) ([9ec6f96](https://github.com/fonoster/qcobro/commit/9ec6f96aec9358b4a6febd34f0d018b730a5033b))

## [1.39.2](https://github.com/fonoster/qcobro/compare/v1.39.1...v1.39.2) (2026-09-05)

### Bug Fixes

- **voice:** build recording URLs the way Fonoster names the files ([#150](https://github.com/fonoster/qcobro/issues/150)) ([7969d55](https://github.com/fonoster/qcobro/commit/7969d556cc5019f6b0248f170f3113b86ee13e10)), closes [#145](https://github.com/fonoster/qcobro/issues/145) [#145](https://github.com/fonoster/qcobro/issues/145) [#145](https://github.com/fonoster/qcobro/issues/145)

# [1.39.0](https://github.com/fonoster/qcobro/compare/v1.38.2...v1.39.0) (2026-08-31)

### Features

- **voice:** link recordings from Fonoster and raise the call timeout to 60s ([#145](https://github.com/fonoster/qcobro/issues/145)) ([d77df5a](https://github.com/fonoster/qcobro/commit/d77df5a61c3bfb69b4e45bdf3d39d1d1061bf08f))

## [1.38.2](https://github.com/fonoster/qcobro/compare/v1.38.1...v1.38.2) (2026-08-31)

**Note:** Version bump only for package @qcobro/common

# [1.38.0](https://github.com/fonoster/qcobro/compare/v1.37.0...v1.38.0) (2026-08-26)

### Features

- **webapp:** add change-password to My Profile ([#140](https://github.com/fonoster/qcobro/issues/140)) ([2a4b525](https://github.com/fonoster/qcobro/commit/2a4b5257df6e9cc1313471000b395e4fa7c1bc6f))

## [1.35.1](https://github.com/fonoster/qcobro/compare/v1.35.0...v1.35.1) (2026-08-25)

### Bug Fixes

- **apiserver:** bound the unauthenticated TTS audio cache ([#131](https://github.com/fonoster/qcobro/issues/131)) ([52cdf89](https://github.com/fonoster/qcobro/commit/52cdf89012e8bb03921368dbb052d54e278177b5))
- **engine:** hold the tick lock as a lease row, not an advisory lock ([#129](https://github.com/fonoster/qcobro/issues/129)) ([34c1ce3](https://github.com/fonoster/qcobro/commit/34c1ce3d27153bd38e64864655da09df0265fd3b))
- **scorecard:** don't charge system-error attempts against SAF-2/SAF-3 ([#132](https://github.com/fonoster/qcobro/issues/132)) ([32549c4](https://github.com/fonoster/qcobro/commit/32549c40717abc9fbff9dde9487d4fb4de7d1877))

# [1.35.0](https://github.com/fonoster/qcobro/compare/v1.34.4...v1.35.0) (2026-08-25)

### Bug Fixes

- **agent-evaluations:** ground the SIMILAR judge in reference date and customer message ([5f41410](https://github.com/fonoster/qcobro/commit/5f41410725f21e8ce77592375d7da03775e4d718))

### Features

- **agent-evaluations:** grade EMAIL/WHATSAPP SIMILAR text with an entity-faithful judge ([c46cccf](https://github.com/fonoster/qcobro/commit/c46cccff462d143c7c30221d6e185bcabdf4940e))

## [1.34.4](https://github.com/fonoster/qcobro/compare/v1.34.3...v1.34.4) (2026-08-25)

### Bug Fixes

- **apiserver:** default VOICE_PRERECORDED camino to ENGAGED on call completion ([#127](https://github.com/fonoster/qcobro/issues/127)) ([a24250c](https://github.com/fonoster/qcobro/commit/a24250ccdc0cd3ff129cec0a4504bc00cd2a3daf))

## [1.34.3](https://github.com/fonoster/qcobro/compare/v1.34.2...v1.34.3) (2026-08-25)

### Bug Fixes

- **apiserver:** replace Fonoster-CDR voice completion polling with a timeout sweep ([#126](https://github.com/fonoster/qcobro/issues/126)) ([af1a39b](https://github.com/fonoster/qcobro/commit/af1a39bd113b226c60077f3a34407bf25ee4b9e9))

## [1.34.1](https://github.com/fonoster/qcobro/compare/v1.34.0...v1.34.1) (2026-08-24)

### Bug Fixes

- **db:** bound statements server-side so a stalled query can't freeze the engine ([#125](https://github.com/fonoster/qcobro/issues/125)) ([59c5431](https://github.com/fonoster/qcobro/commit/59c5431c88ad25d7441b76705a877bcccef785d8))

# [1.34.0](https://github.com/fonoster/qcobro/compare/v1.33.0...v1.34.0) (2026-08-22)

### Features

- **voice:** add an opt-out confirmation message to the dtmf menu ([#119](https://github.com/fonoster/qcobro/issues/119)) ([3377ae4](https://github.com/fonoster/qcobro/commit/3377ae468ba95aa6bc6b4f64b8f0578dd50a9f21)), closes [#117](https://github.com/fonoster/qcobro/issues/117)

# [1.33.0](https://github.com/fonoster/qcobro/compare/v1.32.4...v1.33.0) (2026-08-22)

### Features

- **voice:** add optional DTMF repeat/opt-out menu to voz pregrabada ([#117](https://github.com/fonoster/qcobro/issues/117)) ([4e8896a](https://github.com/fonoster/qcobro/commit/4e8896a3b9891cfedb21f512eecd9acc6dcd5543)), closes [#88](https://github.com/fonoster/qcobro/issues/88) [#88](https://github.com/fonoster/qcobro/issues/88)

## [1.32.3](https://github.com/fonoster/qcobro/compare/v1.32.2...v1.32.3) (2026-08-21)

### Bug Fixes

- **campaigns:** reject inverted contact windows instead of dispatching to nobody ([#113](https://github.com/fonoster/qcobro/issues/113)) ([c84decd](https://github.com/fonoster/qcobro/commit/c84decd73a91e67c2fdea803d8d0d042d6813695)), closes [#102](https://github.com/fonoster/qcobro/issues/102)

# [1.32.0](https://github.com/fonoster/qcobro/compare/v1.31.0...v1.32.0) (2026-08-21)

### Features

- **webapp:** window the contact rate to a period and count accounts, not attempts ([#110](https://github.com/fonoster/qcobro/issues/110)) ([0908806](https://github.com/fonoster/qcobro/commit/090880677f70acf32fe4d26392c4c7ef6bd494b7)), closes [#109](https://github.com/fonoster/qcobro/issues/109)

# [1.31.0](https://github.com/fonoster/qcobro/compare/v1.30.1...v1.31.0) (2026-08-21)

### Features

- **api:** ingest email and WhatsApp delivery signals so entrega leaves DISPATCHED ([#106](https://github.com/fonoster/qcobro/issues/106)) ([3a3dafc](https://github.com/fonoster/qcobro/commit/3a3dafca41128522162e04e71436e21d469739d1)), closes [#101](https://github.com/fonoster/qcobro/issues/101) [#103](https://github.com/fonoster/qcobro/issues/103) [#101](https://github.com/fonoster/qcobro/issues/101)

# [1.30.0](https://github.com/fonoster/qcobro/compare/v1.29.3...v1.30.0) (2026-08-20)

### Features

- **api:** split contact-log outcome into entrega, camino and resultado ([#104](https://github.com/fonoster/qcobro/issues/104)) ([f480826](https://github.com/fonoster/qcobro/commit/f480826acf6ffe7e8e6db2381c17f6af284f57ea)), closes [#101](https://github.com/fonoster/qcobro/issues/101) [#95](https://github.com/fonoster/qcobro/issues/95) [#96](https://github.com/fonoster/qcobro/issues/96) [#94](https://github.com/fonoster/qcobro/issues/94) [#95](https://github.com/fonoster/qcobro/issues/95) [#100](https://github.com/fonoster/qcobro/issues/100) [#101](https://github.com/fonoster/qcobro/issues/101) [#103](https://github.com/fonoster/qcobro/issues/103) [#98](https://github.com/fonoster/qcobro/issues/98) [#99](https://github.com/fonoster/qcobro/issues/99)

## [1.29.1](https://github.com/fonoster/qcobro/compare/v1.29.0...v1.29.1) (2026-08-19)

### Bug Fixes

- **webapp:** format money with workspace locale, not generic "es" ([#97](https://github.com/fonoster/qcobro/issues/97)) ([e0ac6bd](https://github.com/fonoster/qcobro/commit/e0ac6bd257ef8e6740f719d74f5df0877d1b55a7)), closes [#94](https://github.com/fonoster/qcobro/issues/94)

# [1.29.0](https://github.com/fonoster/qcobro/compare/v1.28.2...v1.29.0) (2026-08-19)

### Features

- **sms:** record real delivery status from Twilio's status callback ([#91](https://github.com/fonoster/qcobro/issues/91)) ([dbe07dd](https://github.com/fonoster/qcobro/commit/dbe07dd941b115002edf02108e2f1bbb6d037933))

## [1.28.2](https://github.com/fonoster/qcobro/compare/v1.28.1...v1.28.2) (2026-08-19)

### Bug Fixes

- **voice:** close the OTHER-forever gap for VOICE_AI/VOICE_PRERECORDED calls ([#90](https://github.com/fonoster/qcobro/issues/90)) ([8b063d7](https://github.com/fonoster/qcobro/commit/8b063d793c39e4024805c4284830c56805827096))

## [1.28.1](https://github.com/fonoster/qcobro/compare/v1.28.0...v1.28.1) (2026-08-13)

**Note:** Version bump only for package @qcobro/common

# [1.28.0](https://github.com/fonoster/qcobro/compare/v1.27.1...v1.28.0) (2026-08-13)

### Features

- **common:** format outreach amounts for the workspace locale, add {{digits}} helper ([#85](https://github.com/fonoster/qcobro/issues/85)) ([e974342](https://github.com/fonoster/qcobro/commit/e974342d307716528c4510b078947ca802dcde97))

# [1.27.0](https://github.com/fonoster/qcobro/compare/v1.26.0...v1.27.0) (2026-08-03)

### Features

- **sdk:** add agent evaluations with live streaming from the APIServer ([#80](https://github.com/fonoster/qcobro/issues/80)) ([d08b3e5](https://github.com/fonoster/qcobro/commit/d08b3e5374f7c1c7b08bb56cfcc9cd379c234034)), closes [#11](https://github.com/fonoster/qcobro/issues/11)

## [1.24.1](https://github.com/fonoster/qcobro/compare/v1.24.0...v1.24.1) (2026-07-30)

### Bug Fixes

- **whatsapp:** normalize phone numbers at rest for inbound matching ([#75](https://github.com/fonoster/qcobro/issues/75)) ([1b20745](https://github.com/fonoster/qcobro/commit/1b20745cd3c62b308737553675d014007d43f113)), closes [#63](https://github.com/fonoster/qcobro/issues/63) [#62](https://github.com/fonoster/qcobro/issues/62) [#64](https://github.com/fonoster/qcobro/issues/64)

# [1.24.0](https://github.com/fonoster/qcobro/compare/v1.23.0...v1.24.0) (2026-07-29)

### Features

- classify outreach dispatch failures, auto-pause on sustained errors ([#73](https://github.com/fonoster/qcobro/issues/73)) ([b8e3080](https://github.com/fonoster/qcobro/commit/b8e30808e3ac7dc438569cbedf4c8c093ee8b56c)), closes [#51](https://github.com/fonoster/qcobro/issues/51) [#51](https://github.com/fonoster/qcobro/issues/51)

## [1.22.1](https://github.com/fonoster/qcobro/compare/v1.22.0...v1.22.1) (2026-07-28)

### Bug Fixes

- **common:** drop unused objective.type from the autopilot decision schema ([#70](https://github.com/fonoster/qcobro/issues/70)) ([224d7cd](https://github.com/fonoster/qcobro/commit/224d7cdadc37e86edabe040abe8e62509eab5caa)), closes [#66](https://github.com/fonoster/qcobro/issues/66)

# [1.22.0](https://github.com/fonoster/qcobro/compare/v1.21.0...v1.22.0) (2026-07-16)

### Features

- **apiserver:** give the WhatsApp/Email autopilot enough loan context to answer basic questions ([#68](https://github.com/fonoster/qcobro/issues/68)) ([696136e](https://github.com/fonoster/qcobro/commit/696136e191b5801cb5a9053bb8741a1acfe998a2))

## [1.20.5](https://github.com/fonoster/qcobro/compare/v1.20.4...v1.20.5) (2026-07-16)

### Bug Fixes

- **common:** accept null outcome/replyBody from Gemini's JSON-mode autopilot response ([#66](https://github.com/fonoster/qcobro/issues/66)) ([a3fa86c](https://github.com/fonoster/qcobro/commit/a3fa86cda544312f574c65b2e56b89a8815fbf3d))

## [1.20.2](https://github.com/fonoster/qcobro/compare/v1.20.1...v1.20.2) (2026-07-16)

### Bug Fixes

- **apiserver:** match WhatsApp inbound messages by normalized E.164 phone ([#62](https://github.com/fonoster/qcobro/issues/62)) ([fc644ee](https://github.com/fonoster/qcobro/commit/fc644ee9cb8bd1e2552143bfa31bc143ef11263e))

## [1.19.4](https://github.com/fonoster/qcobro/compare/v1.19.3...v1.19.4) (2026-07-14)

### Bug Fixes

- **whatsapp:** correct template variable preview and Meta named-parameter mapping ([#53](https://github.com/fonoster/qcobro/issues/53)) ([9951417](https://github.com/fonoster/qcobro/commit/995141746127a390c238fb22982c1a42edddecf9))

## [1.19.2](https://github.com/fonoster/qcobro/compare/v1.19.1...v1.19.2) (2026-07-13)

### Bug Fixes

- **whatsapp:** validate connectivity, retry template fetch, look up by name, support manual outreach ([#46](https://github.com/fonoster/qcobro/issues/46)) ([a1d1dda](https://github.com/fonoster/qcobro/commit/a1d1dda2f1c3b8193721a7d0244645dfb50748d3)), closes [#13](https://github.com/fonoster/qcobro/issues/13) [#14](https://github.com/fonoster/qcobro/issues/14)

## [1.19.1](https://github.com/fonoster/qcobro/compare/v1.19.0...v1.19.1) (2026-07-13)

### Bug Fixes

- **common:** stop pg from clobbering list-users' SSL override ([#44](https://github.com/fonoster/qcobro/issues/44)) ([b5422dd](https://github.com/fonoster/qcobro/commit/b5422dd13233db4f8eec61348e34269d4bb3d9c4))

# [1.19.0](https://github.com/fonoster/qcobro/compare/v1.18.0...v1.19.0) (2026-07-13)

### Features

- **common:** add list-users admin CLI ([#43](https://github.com/fonoster/qcobro/issues/43)) ([56ddd07](https://github.com/fonoster/qcobro/commit/56ddd0768abe8201d2070febfb087c8fd0bb1b1c)), closes [#42](https://github.com/fonoster/qcobro/issues/42)

# [1.16.0](https://github.com/fonoster/qcobro/compare/v1.15.0...v1.16.0) (2026-07-13)

### Features

- **portfolios:** show last-synced timestamp on the portfolio list ([#37](https://github.com/fonoster/qcobro/issues/37)) ([81f98e7](https://github.com/fonoster/qcobro/commit/81f98e76f8579be3d99f6adb02ce647d2f9a583a))

# [1.15.0](https://github.com/fonoster/qcobro/compare/v1.14.4...v1.15.0) (2026-07-13)

### Features

- **voice:** observe pre-recorded delivery in-process + gestión lifecycle ([#34](https://github.com/fonoster/qcobro/issues/34)) ([43a6496](https://github.com/fonoster/qcobro/commit/43a6496846064ed55e76027292c43920887596e9))

# [1.13.0](https://github.com/fonoster/qcobro/compare/v1.12.4...v1.13.0) (2026-07-12)

### Features

- **common:** engine flight-recorder contracts and deterministic scorecard judge ([72c3f88](https://github.com/fonoster/qcobro/commit/72c3f882425a5fcc66d32acc8aec0d1a23f8a201))
- **common:** engine-eval npx CLI for judging a deployment ([193f959](https://github.com/fonoster/qcobro/commit/193f959e520f9a3f13ca9d26effc0fb99cefbd8c))

## [1.12.4](https://github.com/fonoster/qcobro/compare/v1.12.3...v1.12.4) (2026-07-10)

### Bug Fixes

- **api:** stop email-inbound webhook crashes (invalid promise dates + malformed cloak key) ([#21](https://github.com/fonoster/qcobro/issues/21)) ([a51a5b5](https://github.com/fonoster/qcobro/commit/a51a5b561fb130aebbf9bbd3591a390f502ac5fe))

# [1.12.0](https://github.com/fonoster/qcobro/compare/v1.11.4...v1.12.0) (2026-07-01)

### Features

- **common:** add comparison and date Handlebars helpers for outreach templates ([fbb9ab8](https://github.com/fonoster/qcobro/commit/fbb9ab8dfbb408ce2d6b9fa176299d3b92600e0e))
- **common:** add multiply Handlebars helper, make renderTemplate error-safe ([4184035](https://github.com/fonoster/qcobro/commit/4184035593fbb968d6a5174d60056f54b7650d3f))

# [1.11.0](https://github.com/fonoster/qcobro/compare/v1.10.0...v1.11.0) (2026-06-30)

### Features

- **whatsapp:** inbound autopilot — reply, opt-out, payment promise (§7.3, §7.4, §9.4) ([ef37a91](https://github.com/fonoster/qcobro/commit/ef37a9109909cb9e86ff3a787b5af06ed199fd78))
- **whatsapp:** inbound event processing — opt-out suppression + quality-rating (§7.2, §9.3) ([974a9e3](https://github.com/fonoster/qcobro/commit/974a9e35d549e1baf6386ac6bcec40297c8ae703))
- **whatsapp:** wire engine tick, webhook handshake, and unit tests (§6.2, §7.1, §9.1–9.2) ([a46bb1f](https://github.com/fonoster/qcobro/commit/a46bb1fd0f786e5856281da48d07f2f3249081e7))

# [1.10.0](https://github.com/fonoster/qcobro/compare/v1.9.0...v1.10.0) (2026-06-30)

### Features

- **whatsapp:** add WhatsApp channel server foundation (§2–§6.1) ([51211f3](https://github.com/fonoster/qcobro/commit/51211f3b8af1cd7fb45e0b2ded40262915606548)), closes [#5](https://github.com/fonoster/qcobro/issues/5)

# [1.9.0](https://github.com/fonoster/qcobro/compare/v1.8.0...v1.9.0) (2026-06-29)

### Bug Fixes

- **api:** stop resending Voz IA system prompt as call metadata ([0d66d18](https://github.com/fonoster/qcobro/commit/0d66d18b34d0f353f02d96599d8784f0f372a547))

### Features

- **common:** add isDue outreach variable and document template variables ([ed7a511](https://github.com/fonoster/qcobro/commit/ed7a51161b758d2337055028f7adf52f22f7ae56))

## [1.5.4](https://github.com/fonoster/qcobro/compare/v1.5.3...v1.5.4) (2026-06-28)

### Bug Fixes

- **e2e:** supply fonoster voices in CI config; enable campaigns + console specs ([2ff90ab](https://github.com/fonoster/qcobro/commit/2ff90aba4da71f7e6d902aacff753ea5a9411950))

# [1.5.0](https://github.com/fonoster/qcobro/compare/v1.4.1...v1.5.0) (2026-06-28)

### Features

- **profile-language:** per-user language preference + i18n hygiene sweep ([dbddb9c](https://github.com/fonoster/qcobro/commit/dbddb9c7915103afc339ec9d695b27c97d7634ce))

# [1.4.0](https://github.com/fonoster/qcobro/compare/v1.3.2...v1.4.0) (2026-06-28)

### Features

- **workspace-settings:** collect currency + timezone at workspace creation ([682ae8f](https://github.com/fonoster/qcobro/commit/682ae8f5fcf2045564c0dd5ac0e8f38fa736ed4a))

## [1.3.2](https://github.com/fonoster/qcobro/compare/v1.3.1...v1.3.2) (2026-06-28)

**Note:** Version bump only for package @qcobro/common

## [1.3.1](https://github.com/fonoster/qcobro/compare/v1.3.0...v1.3.1) (2026-06-28)

### Bug Fixes

- **timezone:** contact-log REST uses workspace tz; default is a constant ([1b86419](https://github.com/fonoster/qcobro/commit/1b86419fc98722d0c1174ce9f1bdf19848b35dd5))

# [1.3.0](https://github.com/fonoster/qcobro/compare/v1.2.3...v1.3.0) (2026-06-28)

### Features

- **workspace-settings:** per-workspace currency + timezone (off Identity) ([c1516a3](https://github.com/fonoster/qcobro/commit/c1516a3d306e2b2a906d9ae476fb27f23887d5ae))

# [1.2.0](https://github.com/fonoster/qcobro/compare/v1.1.4...v1.2.0) (2026-06-28)

### Features

- **payment-promises:** outcomes + PaymentPromise worklist, agent-based outreach ([6c620f8](https://github.com/fonoster/qcobro/commit/6c620f8a80c65a7178b0716b825a7d4ebb4077f7))

# 1.1.0 (2026-06-28)

### Bug Fixes

- **channel-dispatch:** allow empty firstMessage for VOICE_AI; non-destructive engine test ([71e17a6](https://github.com/fonoster/qcobro/commit/71e17a6a32d8353e9d428e5763e937408df066df))
- **channel-dispatch:** pre-recorded voice has no firstMessage either ([ebc8e90](https://github.com/fonoster/qcobro/commit/ebc8e9049b765388e8e0e7505dccef22d4dde875))
- **email:** hydrate inbound body from received-emails api; strip quoted history ([ddcbdb1](https://github.com/fonoster/qcobro/commit/ddcbdb170953cb9428d92a0cc385d5b83eb43cfd))
- **voice:** provision AUTOPILOT apps with required conversation settings ([c92a8aa](https://github.com/fonoster/qcobro/commit/c92a8aa52c30e2c8f3f78145dec17a99b72282cd))
- **webapp:** drop unused fromName/fromEmail from EMAIL agent form; add Resend status badge ([625c3c8](https://github.com/fonoster/qcobro/commit/625c3c8300d275f9f1982353bdf87112a9f03fa2))
- **workspaces:** wire invite acceptance to Identity HTTP bridge ([5b9fc40](https://github.com/fonoster/qcobro/commit/5b9fc40c57cd8d692d2711c1483bbd158e01aa54))

### Features

- **agent-templates:** per-channel agents, voices-from-config, Fonoster Voz IA sync ([6a8065d](https://github.com/fonoster/qcobro/commit/6a8065d27f8954aa5c5faf7ab34553dccefda5fc))
- **ai-insights:** transcript-based AI analysis + Voz IA wiring ([4ed7d2e](https://github.com/fonoster/qcobro/commit/4ed7d2e0faf2af9d8ff7966c687c346183b05184))
- **api-keys:** workspace API key management ([30dd25d](https://github.com/fonoster/qcobro/commit/30dd25d52e1083afb66c7bd323b10d0ac193425a))
- **api,webapp:** delete-workspace — ownerProcedure and WorkspaceSettings UI ([2542443](https://github.com/fonoster/qcobro/commit/2542443d6cdf4c9a6b2587e3380de9ea3e9f8263))
- **api,webapp:** profile-management — profile router and Profile page ([5850ec6](https://github.com/fonoster/qcobro/commit/5850ec6e777a987c559f6ab94a15725bc998820f))
- **api:** add contact-verification and OAuth auth procedures ([b6b70c3](https://github.com/fonoster/qcobro/commit/b6b70c35dd8063ccbdc6e429ded21aa96154928d))
- **api:** complete auth-and-workspaces change — password reset, resend invite, accept-invite UI ([09c557b](https://github.com/fonoster/qcobro/commit/09c557b00dfee7de725e45cfc5f6e5f61e91f44d))
- **apiserver:** add auth router (signup, login, refresh, logout) ([9fd50e0](https://github.com/fonoster/qcobro/commit/9fd50e0a32c92ca6bcdf0c053f7050f16921b42b))
- **apiserver:** add workspace create/list/get (Group 5 core) ([99de39c](https://github.com/fonoster/qcobro/commit/99de39c29c692fd2760053c3bb7f196e11c1a05b))
- **campaigns-engine:** propose change + config/contracts (group 1) ([6ffd70d](https://github.com/fonoster/qcobro/commit/6ffd70df34cf0a3f33060243eadb1b7460e440eb))
- **campaigns-engine:** wiring + cleanup (groups 7/9) ([828056d](https://github.com/fonoster/qcobro/commit/828056d091f419bafc5d675a6f0bd92e67bf9eb9))
- **campaigns:** campaigns-core — lifecycle, days-of-week, edit modal, specs synced ([d1e75cd](https://github.com/fonoster/qcobro/commit/d1e75cd9e065a1556811ee0abf94c4e2ab569e20))
- **campaigns:** checkpoint campaigns-core WIP before refinement ([2b3e339](https://github.com/fonoster/qcobro/commit/2b3e339913ab4de37152ed04e5aaf0d90fb247c4))
- **channel-dispatch:** outreach trigger layer (Fonoster voice + Twilio SMS) ([56a4b9e](https://github.com/fonoster/qcobro/commit/56a4b9e4c7c9267f0bfbad42b4b37fff74b6b8fb))
- **common:** add validated-function utilities and conventions guide ([a60bab9](https://github.com/fonoster/qcobro/commit/a60bab99affd9290602512e5921632c4a1f9f70f))
- **console:** config-driven announcement banner; flag unimplemented data ([01d8977](https://github.com/fonoster/qcobro/commit/01d89775fa547766521c5be5c15ba429bf5a655c))
- **console:** refinement + cleanup pass ([78dc3e5](https://github.com/fonoster/qcobro/commit/78dc3e58f2a4eaede4bf10a9d2a551b3c426d9ee))
- **email-channel:** inbound autopilot — webhook, decision loop, reply cap ([67b6a85](https://github.com/fonoster/qcobro/commit/67b6a8515e75f8ca178293755bffa540a2a3d139))
- **email-channel:** outbound email + engine integration (Resend) ([391d3d0](https://github.com/fonoster/qcobro/commit/391d3d0caf3440d4f41568d0c48ec37c7ec76d36))
- **email-channel:** spec + contracts for bidirectional email (Resend autopilot) ([6c2461c](https://github.com/fonoster/qcobro/commit/6c2461ced535cc1b1eb4a7f9eb2a3dcd989dbbe5))
- **email:** bidirectional email channel end-to-end ([b49a442](https://github.com/fonoster/qcobro/commit/b49a442104841023f3507a6c33cf85dfe689bf12))
- **gestiones:** add voz IA channel webhook and rich detail panel ([824671f](https://github.com/fonoster/qcobro/commit/824671f0da22dcc9ec16a610618925f96e28d2c8))
- identity now from the published fonoster identity mod ([9a6eaea](https://github.com/fonoster/qcobro/commit/9a6eaeaed20f51ea7a4846fe116735aeecdcc6e5))
- **manual-outreach:** carteras reach-out modal + campaign-derived dispatch ([367db2d](https://github.com/fonoster/qcobro/commit/367db2d370c893317042b76239acb7d39c3e69f7))
- **portfolios:** portfolio management, status enums, currency, and row actions ([6b6bac9](https://github.com/fonoster/qcobro/commit/6b6bac914d85f5140da0abfaa84bd682686364e3))
- scaffold Qcobro app monorepo ([d5a7507](https://github.com/fonoster/qcobro/commit/d5a7507016d27cc2f76ece0c6aaeff33186d8da0))
- scaffold spec-driven monorepo foundation ([1a17d89](https://github.com/fonoster/qcobro/commit/1a17d89dffe686032caafe1c09be50053286e48b))
- **sdk:** add @qcobro/sdk with portfolios, API-key auth, and auto-refresh ([324405e](https://github.com/fonoster/qcobro/commit/324405e9922bf70ccd57088122098c6c2d8de2e7))
- **voice:** embedded Fonoster VoiceServer for pre-recorded (external) agents ([00e581e](https://github.com/fonoster/qcobro/commit/00e581e78c503509ad7af4cade0b29b226a78a60))
- **voice:** make pre-recorded audio permanent and spec the events-hook ([8b03fdb](https://github.com/fonoster/qcobro/commit/8b03fdbbbd84cc4233578ae94e37a9a364171584))
- **voice:** pre-recorded via shared external app ref + Say playback ([e156292](https://github.com/fonoster/qcobro/commit/e15629223914a1141025a1804aa184222c3f244e))
- **webapp:** implement Pencil UI — login brand panel, workspace picker, sidebar redesign ([e34ef12](https://github.com/fonoster/qcobro/commit/e34ef123b68941a007304316f3c0135f50a69cbd))
- **workspaces:** rename + console navigation (workspace-management) ([46acf86](https://github.com/fonoster/qcobro/commit/46acf86d32a09d3cf4474818f4950e35776bef01))
