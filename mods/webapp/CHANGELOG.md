# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [6.5.0](https://github.com/fonoster/qcobro/compare/v6.4.2...v6.5.0) (2027-01-01)

**Note:** Version bump only for package @qcobro/webapp

## [6.4.1](https://github.com/fonoster/qcobro/compare/v6.4.0...v6.4.1) (2026-12-19)

### Bug Fixes

- **webapp:** show the whole contact view and open it from its row ([#309](https://github.com/fonoster/qcobro/issues/309)) ([65d0537](https://github.com/fonoster/qcobro/commit/65d0537b1a4e7e7a2a321163f53ddd59a5160b32))

# [6.4.0](https://github.com/fonoster/qcobro/compare/v6.3.0...v6.4.0) (2026-12-19)

**Note:** Version bump only for package @qcobro/webapp

# [6.3.0](https://github.com/fonoster/qcobro/compare/v6.2.1...v6.3.0) (2026-12-19)

### Features

- **webapp:** redesign detail views, Integraciones and sign-in ([#307](https://github.com/fonoster/qcobro/issues/307)) ([3066dd7](https://github.com/fonoster/qcobro/commit/3066dd7f5a80e1e170a376b4459c5dfd00c0c70d))

## [6.2.1](https://github.com/fonoster/qcobro/compare/v6.2.0...v6.2.1) (2026-12-19)

**Note:** Version bump only for package @qcobro/webapp

# [6.2.0](https://github.com/fonoster/qcobro/compare/v6.1.0...v6.2.0) (2026-12-18)

### Features

- **webapp:** add a quick link per channel to Agentes IA ([#304](https://github.com/fonoster/qcobro/issues/304)) ([569291a](https://github.com/fonoster/qcobro/commit/569291a1eab7c6bbdffa39cf0de8adf13d63d63e))

# [6.1.0](https://github.com/fonoster/qcobro/compare/v6.0.0...v6.1.0) (2026-12-18)

### Features

- **webapp:** refresh the console text, icons and Panel ([#303](https://github.com/fonoster/qcobro/issues/303)) ([aa99b58](https://github.com/fonoster/qcobro/commit/aa99b58f614a2371dba5446bf9fc135a0161a22f))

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

**Note:** Version bump only for package @qcobro/webapp

# [4.7.0](https://github.com/fonoster/qcobro/compare/v4.6.1...v4.7.0) (2026-12-18)

**Note:** Version bump only for package @qcobro/webapp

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

**Note:** Version bump only for package @qcobro/webapp

# [4.3.0](https://github.com/fonoster/qcobro/compare/v4.2.1...v4.3.0) (2026-12-11)

### Features

- **voice:** hang up Voz IA calls on a detected machine ([#269](https://github.com/fonoster/qcobro/issues/269)) ([d56d883](https://github.com/fonoster/qcobro/commit/d56d88320ceae9e298be13db0aad456a5c2cd6b3))

# [4.2.0](https://github.com/fonoster/qcobro/compare/v4.1.6...v4.2.0) (2026-11-20)

### Features

- **console:** rebuild the console on Fonoster's design system ([#251](https://github.com/fonoster/qcobro/issues/251)) ([f66a81c](https://github.com/fonoster/qcobro/commit/f66a81c601072f40c252781cf5a31c7581d58426)), closes [#011900](https://github.com/fonoster/qcobro/issues/011900) [#39E19](https://github.com/fonoster/qcobro/issues/39E19) [#247](https://github.com/fonoster/qcobro/issues/247) [#248](https://github.com/fonoster/qcobro/issues/248) [#249](https://github.com/fonoster/qcobro/issues/249) [#250](https://github.com/fonoster/qcobro/issues/250) [#247](https://github.com/fonoster/qcobro/issues/247) [#249](https://github.com/fonoster/qcobro/issues/249) [#247](https://github.com/fonoster/qcobro/issues/247) [#247](https://github.com/fonoster/qcobro/issues/247) [#248](https://github.com/fonoster/qcobro/issues/248) [#249](https://github.com/fonoster/qcobro/issues/249) [#250](https://github.com/fonoster/qcobro/issues/250) [#247](https://github.com/fonoster/qcobro/issues/247) [#247](https://github.com/fonoster/qcobro/issues/247) [#247](https://github.com/fonoster/qcobro/issues/247)

## [4.1.4](https://github.com/fonoster/qcobro/compare/v4.1.3...v4.1.4) (2026-11-19)

**Note:** Version bump only for package @qcobro/webapp

## [4.1.3](https://github.com/fonoster/qcobro/compare/v4.1.2...v4.1.3) (2026-11-18)

**Note:** Version bump only for package @qcobro/webapp

## [4.1.2](https://github.com/fonoster/qcobro/compare/v4.1.1...v4.1.2) (2026-11-18)

**Note:** Version bump only for package @qcobro/webapp

## [4.1.1](https://github.com/fonoster/qcobro/compare/v4.1.0...v4.1.1) (2026-11-18)

### Bug Fixes

- **console:** show the channel in the Promesas Canal column ([#227](https://github.com/fonoster/qcobro/issues/227)) ([616fc2b](https://github.com/fonoster/qcobro/commit/616fc2bf27c9977d0d4a80e9af5a82ffb630c1d7))

# [4.1.0](https://github.com/fonoster/qcobro/compare/v4.0.0...v4.1.0) (2026-11-18)

**Note:** Version bump only for package @qcobro/webapp

# [4.0.0](https://github.com/fonoster/qcobro/compare/v3.2.0...v4.0.0) (2026-11-18)

**Note:** Version bump only for package @qcobro/webapp

# [3.2.0](https://github.com/fonoster/qcobro/compare/v3.1.1...v3.2.0) (2026-11-18)

### Features

- **console:** show a portfolio's recoveries and import with recovery detection by default ([#220](https://github.com/fonoster/qcobro/issues/220)) ([16e8bf0](https://github.com/fonoster/qcobro/commit/16e8bf0691874c6e33c8a8ce31707b2aa48fd570)), closes [#210](https://github.com/fonoster/qcobro/issues/210)

# [3.1.0](https://github.com/fonoster/qcobro/compare/v3.0.0...v3.1.0) (2026-11-18)

### Features

- **console:** show Recuperado by period on Inicio and Carteras ([#219](https://github.com/fonoster/qcobro/issues/219)) ([5daabaf](https://github.com/fonoster/qcobro/commit/5daabaf1317c104c7cd4c374279d682785ffbc10)), closes [#209](https://github.com/fonoster/qcobro/issues/209) [#209](https://github.com/fonoster/qcobro/issues/209) [#209](https://github.com/fonoster/qcobro/issues/209)

# [3.0.0](https://github.com/fonoster/qcobro/compare/v2.2.0...v3.0.0) (2026-11-18)

**Note:** Version bump only for package @qcobro/webapp

# [2.2.0](https://github.com/fonoster/qcobro/compare/v2.1.0...v2.2.0) (2026-11-18)

**Note:** Version bump only for package @qcobro/webapp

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

**Note:** Version bump only for package @qcobro/webapp

## [1.52.1](https://github.com/fonoster/qcobro/compare/v1.52.0...v1.52.1) (2026-09-18)

**Note:** Version bump only for package @qcobro/webapp

# [1.52.0](https://github.com/fonoster/qcobro/compare/v1.51.0...v1.52.0) (2026-09-18)

### Features

- Voz IA barge-in, es-419 default and multilingual language option ([#190](https://github.com/fonoster/qcobro/issues/190)) ([1f66879](https://github.com/fonoster/qcobro/commit/1f668791ebc18fcafdf832cd7299035e95e79a59))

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

**Note:** Version bump only for package @qcobro/webapp

# [1.47.0](https://github.com/fonoster/qcobro/compare/v1.46.1...v1.47.0) (2026-09-11)

### Features

- **webapp:** show what an SMS template will cost to send ([#148](https://github.com/fonoster/qcobro/issues/148)) ([#177](https://github.com/fonoster/qcobro/issues/177)) ([83d0a10](https://github.com/fonoster/qcobro/commit/83d0a1044febbeab2728d18e1cf29469bd443372))

## [1.46.1](https://github.com/fonoster/qcobro/compare/v1.46.0...v1.46.1) (2026-09-10)

**Note:** Version bump only for package @qcobro/webapp

# [1.46.0](https://github.com/fonoster/qcobro/compare/v1.45.2...v1.46.0) (2026-09-10)

### Features

- **agent-templates:** per-template Voz IA idle options ([#169](https://github.com/fonoster/qcobro/issues/169)) ([dafd1da](https://github.com/fonoster/qcobro/commit/dafd1da0055865830d2000ba28ff117ab3b352c5)), closes [#165](https://github.com/fonoster/qcobro/issues/165) [#165](https://github.com/fonoster/qcobro/issues/165)

# [1.45.0](https://github.com/fonoster/qcobro/compare/v1.44.0...v1.45.0) (2026-09-10)

**Note:** Version bump only for package @qcobro/webapp

# [1.44.0](https://github.com/fonoster/qcobro/compare/v1.43.0...v1.44.0) (2026-09-10)

**Note:** Version bump only for package @qcobro/webapp

# [1.43.0](https://github.com/fonoster/qcobro/compare/v1.42.2...v1.43.0) (2026-09-10)

### Features

- dark mode for the operator console ([#163](https://github.com/fonoster/qcobro/issues/163)) ([1a45cb7](https://github.com/fonoster/qcobro/commit/1a45cb7e1b11fb9e1430fb0e5ef851e174f094ea))

## [1.42.1](https://github.com/fonoster/qcobro/compare/v1.42.0...v1.42.1) (2026-09-10)

### Bug Fixes

- **webapp:** route dialog errors through the Dialog error prop ([#158](https://github.com/fonoster/qcobro/issues/158)) ([1a97076](https://github.com/fonoster/qcobro/commit/1a97076d05415effae04ff2ddf164afa90cc08f5)), closes [#113](https://github.com/fonoster/qcobro/issues/113) [#115](https://github.com/fonoster/qcobro/issues/115)

# [1.42.0](https://github.com/fonoster/qcobro/compare/v1.41.1...v1.42.0) (2026-09-10)

### Features

- **webapp:** add example placeholder/hint text to console forms ([#118](https://github.com/fonoster/qcobro/issues/118)) ([#157](https://github.com/fonoster/qcobro/issues/157)) ([41ab8c6](https://github.com/fonoster/qcobro/commit/41ab8c696e30d63fb402e4a91dceeecd65807f45)), closes [#117](https://github.com/fonoster/qcobro/issues/117)

## [1.41.1](https://github.com/fonoster/qcobro/compare/v1.41.0...v1.41.1) (2026-09-10)

### Bug Fixes

- **webapp:** hide admin-only member actions from non-admin viewers ([#156](https://github.com/fonoster/qcobro/issues/156)) ([80c8e98](https://github.com/fonoster/qcobro/commit/80c8e984904b2edd7ba51555b1b5f51255dcc246)), closes [#147](https://github.com/fonoster/qcobro/issues/147)

## [1.40.1](https://github.com/fonoster/qcobro/compare/v1.40.0...v1.40.1) (2026-09-09)

### Bug Fixes

- **webapp:** play the real call recording on pre-recorded gestiones, and remove TTS playback ([#154](https://github.com/fonoster/qcobro/issues/154)) ([ef4d451](https://github.com/fonoster/qcobro/commit/ef4d451a7f7b050a68e75dd4c1f19d33d9b85ea8))

## [1.39.3](https://github.com/fonoster/qcobro/compare/v1.39.2...v1.39.3) (2026-09-08)

### Bug Fixes

- **voice:** classify voice failures from the call record, and rename the contact-log axes to English ([#151](https://github.com/fonoster/qcobro/issues/151)) ([9ec6f96](https://github.com/fonoster/qcobro/commit/9ec6f96aec9358b4a6febd34f0d018b730a5033b))

## [1.39.2](https://github.com/fonoster/qcobro/compare/v1.39.1...v1.39.2) (2026-09-05)

**Note:** Version bump only for package @qcobro/webapp

# [1.39.0](https://github.com/fonoster/qcobro/compare/v1.38.2...v1.39.0) (2026-08-31)

### Features

- **voice:** link recordings from Fonoster and raise the call timeout to 60s ([#145](https://github.com/fonoster/qcobro/issues/145)) ([d77df5a](https://github.com/fonoster/qcobro/commit/d77df5a61c3bfb69b4e45bdf3d39d1d1061bf08f))

## [1.38.2](https://github.com/fonoster/qcobro/compare/v1.38.1...v1.38.2) (2026-08-31)

**Note:** Version bump only for package @qcobro/webapp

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

**Note:** Version bump only for package @qcobro/webapp

# [1.35.0](https://github.com/fonoster/qcobro/compare/v1.34.4...v1.35.0) (2026-08-25)

**Note:** Version bump only for package @qcobro/webapp

## [1.34.4](https://github.com/fonoster/qcobro/compare/v1.34.3...v1.34.4) (2026-08-25)

**Note:** Version bump only for package @qcobro/webapp

## [1.34.3](https://github.com/fonoster/qcobro/compare/v1.34.2...v1.34.3) (2026-08-25)

**Note:** Version bump only for package @qcobro/webapp

## [1.34.2](https://github.com/fonoster/qcobro/compare/v1.34.1...v1.34.2) (2026-08-25)

**Note:** Version bump only for package @qcobro/webapp

## [1.34.1](https://github.com/fonoster/qcobro/compare/v1.34.0...v1.34.1) (2026-08-24)

**Note:** Version bump only for package @qcobro/webapp

# [1.34.0](https://github.com/fonoster/qcobro/compare/v1.33.0...v1.34.0) (2026-08-22)

### Features

- **voice:** add an opt-out confirmation message to the dtmf menu ([#119](https://github.com/fonoster/qcobro/issues/119)) ([3377ae4](https://github.com/fonoster/qcobro/commit/3377ae468ba95aa6bc6b4f64b8f0578dd50a9f21)), closes [#117](https://github.com/fonoster/qcobro/issues/117)

# [1.33.0](https://github.com/fonoster/qcobro/compare/v1.32.4...v1.33.0) (2026-08-22)

### Features

- **voice:** add optional DTMF repeat/opt-out menu to voz pregrabada ([#117](https://github.com/fonoster/qcobro/issues/117)) ([4e8896a](https://github.com/fonoster/qcobro/commit/4e8896a3b9891cfedb21f512eecd9acc6dcd5543)), closes [#88](https://github.com/fonoster/qcobro/issues/88) [#88](https://github.com/fonoster/qcobro/issues/88)

## [1.32.3](https://github.com/fonoster/qcobro/compare/v1.32.2...v1.32.3) (2026-08-21)

### Bug Fixes

- **campaigns:** reject inverted contact windows instead of dispatching to nobody ([#113](https://github.com/fonoster/qcobro/issues/113)) ([c84decd](https://github.com/fonoster/qcobro/commit/c84decd73a91e67c2fdea803d8d0d042d6813695)), closes [#102](https://github.com/fonoster/qcobro/issues/102)

## [1.32.1](https://github.com/fonoster/qcobro/compare/v1.32.0...v1.32.1) (2026-08-21)

### Bug Fixes

- **webapp:** align KPI card notes and make the period control usable ([#111](https://github.com/fonoster/qcobro/issues/111)) ([0e4d61c](https://github.com/fonoster/qcobro/commit/0e4d61c6225e770802a58421d53b15efb7067baf))

# [1.32.0](https://github.com/fonoster/qcobro/compare/v1.31.0...v1.32.0) (2026-08-21)

### Features

- **webapp:** window the contact rate to a period and count accounts, not attempts ([#110](https://github.com/fonoster/qcobro/issues/110)) ([0908806](https://github.com/fonoster/qcobro/commit/090880677f70acf32fe4d26392c4c7ef6bd494b7)), closes [#109](https://github.com/fonoster/qcobro/issues/109)

# [1.31.0](https://github.com/fonoster/qcobro/compare/v1.30.1...v1.31.0) (2026-08-21)

**Note:** Version bump only for package @qcobro/webapp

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

**Note:** Version bump only for package @qcobro/webapp

## [1.28.2](https://github.com/fonoster/qcobro/compare/v1.28.1...v1.28.2) (2026-08-19)

**Note:** Version bump only for package @qcobro/webapp

## [1.28.1](https://github.com/fonoster/qcobro/compare/v1.28.0...v1.28.1) (2026-08-13)

**Note:** Version bump only for package @qcobro/webapp

# [1.28.0](https://github.com/fonoster/qcobro/compare/v1.27.1...v1.28.0) (2026-08-13)

### Features

- **common:** format outreach amounts for the workspace locale, add {{digits}} helper ([#85](https://github.com/fonoster/qcobro/issues/85)) ([e974342](https://github.com/fonoster/qcobro/commit/e974342d307716528c4510b078947ca802dcde97))

## [1.27.1](https://github.com/fonoster/qcobro/compare/v1.27.0...v1.27.1) (2026-08-03)

### Bug Fixes

- **gestiones:** generate AI insight for WhatsApp threads, fix mislabeled section ([#81](https://github.com/fonoster/qcobro/issues/81)) ([8755af2](https://github.com/fonoster/qcobro/commit/8755af229875e8faab24fc3ed4bfa0021cd165f8))

# [1.27.0](https://github.com/fonoster/qcobro/compare/v1.26.0...v1.27.0) (2026-08-03)

**Note:** Version bump only for package @qcobro/webapp

# [1.26.0](https://github.com/fonoster/qcobro/compare/v1.25.0...v1.26.0) (2026-07-30)

### Features

- **realtime:** stream Gestiones list and Gestión detail live over WebSocket ([#77](https://github.com/fonoster/qcobro/issues/77)) ([54b676b](https://github.com/fonoster/qcobro/commit/54b676b99ab1a43411d483c3b59682a29e5b2703)), closes [#60](https://github.com/fonoster/qcobro/issues/60)

## [1.24.1](https://github.com/fonoster/qcobro/compare/v1.24.0...v1.24.1) (2026-07-30)

**Note:** Version bump only for package @qcobro/webapp

# [1.24.0](https://github.com/fonoster/qcobro/compare/v1.23.0...v1.24.0) (2026-07-29)

### Features

- classify outreach dispatch failures, auto-pause on sustained errors ([#73](https://github.com/fonoster/qcobro/issues/73)) ([b8e3080](https://github.com/fonoster/qcobro/commit/b8e30808e3ac7dc438569cbedf4c8c093ee8b56c)), closes [#51](https://github.com/fonoster/qcobro/issues/51) [#51](https://github.com/fonoster/qcobro/issues/51)

## [1.22.1](https://github.com/fonoster/qcobro/compare/v1.22.0...v1.22.1) (2026-07-28)

**Note:** Version bump only for package @qcobro/webapp

# [1.22.0](https://github.com/fonoster/qcobro/compare/v1.21.0...v1.22.0) (2026-07-16)

**Note:** Version bump only for package @qcobro/webapp

# [1.21.0](https://github.com/fonoster/qcobro/compare/v1.20.5...v1.21.0) (2026-07-16)

### Features

- **webapp:** make the account external ID copyable in gestión-detail metadata ([#67](https://github.com/fonoster/qcobro/issues/67)) ([6ea93a0](https://github.com/fonoster/qcobro/commit/6ea93a06bddbc8da8f06c4aedd33f2330c6162f1))

## [1.20.5](https://github.com/fonoster/qcobro/compare/v1.20.4...v1.20.5) (2026-07-16)

**Note:** Version bump only for package @qcobro/webapp

## [1.20.2](https://github.com/fonoster/qcobro/compare/v1.20.1...v1.20.2) (2026-07-16)

**Note:** Version bump only for package @qcobro/webapp

# [1.20.0](https://github.com/fonoster/qcobro/compare/v1.19.6...v1.20.0) (2026-07-16)

### Features

- **webapp:** show Gestión ID in gestión-detail metadata ([#58](https://github.com/fonoster/qcobro/issues/58)) ([2d564b6](https://github.com/fonoster/qcobro/commit/2d564b6c89f18cdf9cee816a37f602655d49a067))

## [1.19.6](https://github.com/fonoster/qcobro/compare/v1.19.5...v1.19.6) (2026-07-15)

### Bug Fixes

- **webapp:** generalize Voz IA gestión-detail call title ([#57](https://github.com/fonoster/qcobro/issues/57)) ([f90bab3](https://github.com/fonoster/qcobro/commit/f90bab348bedb1b4ad65b244075db861e7b98a4a))

## [1.19.4](https://github.com/fonoster/qcobro/compare/v1.19.3...v1.19.4) (2026-07-14)

### Bug Fixes

- **whatsapp:** correct template variable preview and Meta named-parameter mapping ([#53](https://github.com/fonoster/qcobro/issues/53)) ([9951417](https://github.com/fonoster/qcobro/commit/995141746127a390c238fb22982c1a42edddecf9))

## [1.19.3](https://github.com/fonoster/qcobro/compare/v1.19.2...v1.19.3) (2026-07-14)

### Bug Fixes

- **webapp:** remove double border on WhatsApp initial message ([#50](https://github.com/fonoster/qcobro/issues/50)) ([b8e1fca](https://github.com/fonoster/qcobro/commit/b8e1fcaf0079d880d629fd500fd23ce19ea86805))

## [1.19.2](https://github.com/fonoster/qcobro/compare/v1.19.1...v1.19.2) (2026-07-13)

### Bug Fixes

- **whatsapp:** validate connectivity, retry template fetch, look up by name, support manual outreach ([#46](https://github.com/fonoster/qcobro/issues/46)) ([a1d1dda](https://github.com/fonoster/qcobro/commit/a1d1dda2f1c3b8193721a7d0244645dfb50748d3)), closes [#13](https://github.com/fonoster/qcobro/issues/13) [#14](https://github.com/fonoster/qcobro/issues/14)

## [1.19.1](https://github.com/fonoster/qcobro/compare/v1.19.0...v1.19.1) (2026-07-13)

**Note:** Version bump only for package @qcobro/webapp

# [1.19.0](https://github.com/fonoster/qcobro/compare/v1.18.0...v1.19.0) (2026-07-13)

**Note:** Version bump only for package @qcobro/webapp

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

# [1.13.0](https://github.com/fonoster/qcobro/compare/v1.12.4...v1.13.0) (2026-07-12)

**Note:** Version bump only for package @qcobro/webapp

## [1.12.4](https://github.com/fonoster/qcobro/compare/v1.12.3...v1.12.4) (2026-07-10)

**Note:** Version bump only for package @qcobro/webapp

## [1.12.3](https://github.com/fonoster/qcobro/compare/v1.12.2...v1.12.3) (2026-07-01)

### Bug Fixes

- **webapp:** use modal for adding WhatsApp sender numbers ([cffa04a](https://github.com/fonoster/qcobro/commit/cffa04aef6b9c7379cf88ccc62bc3c6e2de6ba7d))

## [1.12.2](https://github.com/fonoster/qcobro/compare/v1.12.1...v1.12.2) (2026-07-01)

### Bug Fixes

- **gestiones:** match EMAIL gestión detail's dedicated (not generic) insight ([36672a7](https://github.com/fonoster/qcobro/commit/36672a761faba24002f17eaeaf19f3e819ed85ff))

# [1.12.0](https://github.com/fonoster/qcobro/compare/v1.11.4...v1.12.0) (2026-07-01)

### Features

- **webapp:** add account metadata expander to portfolio account detail dialog ([d6fa278](https://github.com/fonoster/qcobro/commit/d6fa278f7155a256995443c3069ae57d1825ba4d))

# [1.11.0](https://github.com/fonoster/qcobro/compare/v1.10.0...v1.11.0) (2026-06-30)

### Bug Fixes

- **webapp:** proactive silent token refresh — no more mid-session logouts ([6288a0b](https://github.com/fonoster/qcobro/commit/6288a0b6b0730710bbb70811febc457c757e67fd))

### Features

- **whatsapp:** web console — integrations page, agent modal, campaign sender, gestión thread ([7885031](https://github.com/fonoster/qcobro/commit/7885031a859d5dad9a4d6911181857e43f73f48e))

# [1.10.0](https://github.com/fonoster/qcobro/compare/v1.9.0...v1.10.0) (2026-06-30)

### Features

- **webapp:** agent edit modal, table actions right-aligned, docs realistic IDs ([38a5031](https://github.com/fonoster/qcobro/commit/38a5031011c17a968d7eb762367054b4d8d2d21e))

# [1.9.0](https://github.com/fonoster/qcobro/compare/v1.8.0...v1.9.0) (2026-06-29)

### Features

- **common:** add isDue outreach variable and document template variables ([ed7a511](https://github.com/fonoster/qcobro/commit/ed7a51161b758d2337055028f7adf52f22f7ae56))

# [1.8.0](https://github.com/fonoster/qcobro/compare/v1.7.0...v1.8.0) (2026-06-29)

### Features

- **webapp:** surface copyable workspace accessKeyId on cards and dashboard ([7cc52a8](https://github.com/fonoster/qcobro/commit/7cc52a863b0b9ac50350ef4908f534b6497c5a18))

# [1.6.0](https://github.com/fonoster/qcobro/compare/v1.5.6...v1.6.0) (2026-06-28)

### Features

- **webapp:** account menu on workspaces hub + account-level profile ([#10](https://github.com/fonoster/qcobro/issues/10)) ([14cb064](https://github.com/fonoster/qcobro/commit/14cb064cf2746cf20f782aefa67c387faf74085c)), closes [#9](https://github.com/fonoster/qcobro/issues/9)

## [1.5.6](https://github.com/fonoster/qcobro/compare/v1.5.5...v1.5.6) (2026-06-28)

### Bug Fixes

- **webapp:** show the per-channel insight for email too; enable gestiones-channels ([f2756b3](https://github.com/fonoster/qcobro/commit/f2756b378cf4f0ac6f5d754cf52e4649c9c2b633))

## [1.5.5](https://github.com/fonoster/qcobro/compare/v1.5.4...v1.5.5) (2026-06-28)

### Bug Fixes

- **webapp:** staleTime 0 so navigating refetches lists ([b559e1e](https://github.com/fonoster/qcobro/commit/b559e1ecc53879f1477c54ff03bc326f8c9718bb))

## [1.5.4](https://github.com/fonoster/qcobro/compare/v1.5.3...v1.5.4) (2026-06-28)

**Note:** Version bump only for package @qcobro/webapp

## [1.5.3](https://github.com/fonoster/qcobro/compare/v1.5.2...v1.5.3) (2026-06-28)

### Bug Fixes

- **webapp:** refresh workspaces.list after creating a workspace ([57f750a](https://github.com/fonoster/qcobro/commit/57f750afd10fcc3729c96f83546c9778e122d0a7))

# [1.5.0](https://github.com/fonoster/qcobro/compare/v1.4.1...v1.5.0) (2026-06-28)

### Features

- **profile-language:** per-user language preference + i18n hygiene sweep ([dbddb9c](https://github.com/fonoster/qcobro/commit/dbddb9c7915103afc339ec9d695b27c97d7634ce))

# [1.4.0](https://github.com/fonoster/qcobro/compare/v1.3.2...v1.4.0) (2026-06-28)

### Features

- **workspace-settings:** collect currency + timezone at workspace creation ([682ae8f](https://github.com/fonoster/qcobro/commit/682ae8f5fcf2045564c0dd5ac0e8f38fa736ed4a))

## [1.3.2](https://github.com/fonoster/qcobro/compare/v1.3.1...v1.3.2) (2026-06-28)

**Note:** Version bump only for package @qcobro/webapp

## [1.3.1](https://github.com/fonoster/qcobro/compare/v1.3.0...v1.3.1) (2026-06-28)

**Note:** Version bump only for package @qcobro/webapp

# [1.3.0](https://github.com/fonoster/qcobro/compare/v1.2.3...v1.3.0) (2026-06-28)

### Features

- **webapp:** live dashboard KPIs + contact rate; hide WhatsApp; drop dead-ends ([6bdd06d](https://github.com/fonoster/qcobro/commit/6bdd06d61aa0963507e232f1b612d322e866e5b6))
- **workspace-settings:** per-workspace currency + timezone (off Identity) ([c1516a3](https://github.com/fonoster/qcobro/commit/c1516a3d306e2b2a906d9ae476fb27f23887d5ae))

## [1.2.3](https://github.com/fonoster/qcobro/compare/v1.2.2...v1.2.3) (2026-06-28)

### Bug Fixes

- **webapp:** create-workspace region defaults to NYC01, close button cursor ([9196f48](https://github.com/fonoster/qcobro/commit/9196f487fb98d76670eef424ac2fa77344ec0e71))

# [1.2.0](https://github.com/fonoster/qcobro/compare/v1.1.4...v1.2.0) (2026-06-28)

### Features

- **payment-promises:** outcomes + PaymentPromise worklist, agent-based outreach ([6c620f8](https://github.com/fonoster/qcobro/commit/6c620f8a80c65a7178b0716b825a7d4ebb4077f7))

## [1.1.4](https://github.com/fonoster/qcobro/compare/v1.1.3...v1.1.4) (2026-06-28)

### Bug Fixes

- **webapp:** update PaymentPromises page content after rename ([89c5e44](https://github.com/fonoster/qcobro/commit/89c5e44edb318a3ccb0a299d913cc947de1bc1b5))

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
- **console:** match dashboard recent-gestión icons to the agent channel ([45dd383](https://github.com/fonoster/qcobro/commit/45dd383b17d1334289cd2601084e0fd3cdeaed6e))
- **console:** show profile name in nav-bar user menu ([af24633](https://github.com/fonoster/qcobro/commit/af246335cd2db9aaf88e7bd7ea6869a06f4174c7))
- **e2e:** correct invite-acceptance test selectors and route ([682cfbd](https://github.com/fonoster/qcobro/commit/682cfbde8e8045f597bdd5e2ad13732e362c6f4a))
- **voice:** provision AUTOPILOT apps with required conversation settings ([c92a8aa](https://github.com/fonoster/qcobro/commit/c92a8aa52c30e2c8f3f78145dec17a99b72282cd))
- **webapp:** drop unused fromName/fromEmail from EMAIL agent form; add Resend status badge ([625c3c8](https://github.com/fonoster/qcobro/commit/625c3c8300d275f9f1982353bdf87112a9f03fa2))
- **webapp:** keep the sidebar fixed; only the content scrolls ([3413b87](https://github.com/fonoster/qcobro/commit/3413b87eb95b4b4c64901ab28b474dbcb773d1c0))
- **webapp:** remove Saldo nav item and member status dots ([afdc87e](https://github.com/fonoster/qcobro/commit/afdc87ef27441f77db43d60d4dc6bc02a987c8f6))
- **webapp:** resolve unknown ReactNode type error in GestionDetail email header ([2089419](https://github.com/fonoster/qcobro/commit/2089419be128afd0a025a9a0147bff47be62ef3c))
- **webapp:** surface email systemPrompt on detail page, fix dialog scroll and user menu z-index ([83b9945](https://github.com/fonoster/qcobro/commit/83b99451660cb1cdf0b14156bac63450366850f6))
- **workspaces:** wire invite acceptance to Identity HTTP bridge ([5b9fc40](https://github.com/fonoster/qcobro/commit/5b9fc40c57cd8d692d2711c1483bbd158e01aa54))

### Features

- **agent-templates:** per-channel agents, voices-from-config, Fonoster Voz IA sync ([6a8065d](https://github.com/fonoster/qcobro/commit/6a8065d27f8954aa5c5faf7ab34553dccefda5fc))
- **ai-insights:** transcript-based AI analysis + Voz IA wiring ([4ed7d2e](https://github.com/fonoster/qcobro/commit/4ed7d2e0faf2af9d8ff7966c687c346183b05184))
- **api-keys:** workspace API key management ([30dd25d](https://github.com/fonoster/qcobro/commit/30dd25d52e1083afb66c7bd323b10d0ac193425a))
- **api,webapp:** delete-workspace — ownerProcedure and WorkspaceSettings UI ([2542443](https://github.com/fonoster/qcobro/commit/2542443d6cdf4c9a6b2587e3380de9ea3e9f8263))
- **api,webapp:** profile-management — profile router and Profile page ([5850ec6](https://github.com/fonoster/qcobro/commit/5850ec6e777a987c559f6ab94a15725bc998820f))
- **api:** complete auth-and-workspaces change — password reset, resend invite, accept-invite UI ([09c557b](https://github.com/fonoster/qcobro/commit/09c557b00dfee7de725e45cfc5f6e5f61e91f44d))
- **campaigns:** campaigns-core — lifecycle, days-of-week, edit modal, specs synced ([d1e75cd](https://github.com/fonoster/qcobro/commit/d1e75cd9e065a1556811ee0abf94c4e2ab569e20))
- **campaigns:** checkpoint campaigns-core WIP before refinement ([2b3e339](https://github.com/fonoster/qcobro/commit/2b3e339913ab4de37152ed04e5aaf0d90fb247c4))
- **console:** config-driven announcement banner; flag unimplemented data ([01d8977](https://github.com/fonoster/qcobro/commit/01d89775fa547766521c5be5c15ba429bf5a655c))
- **console:** refinement + cleanup pass ([78dc3e5](https://github.com/fonoster/qcobro/commit/78dc3e58f2a4eaede4bf10a9d2a551b3c426d9ee))
- **console:** show real cartera and member counts in workspace picker ([ef4ab5c](https://github.com/fonoster/qcobro/commit/ef4ab5cae40ce81fad1292ed313c840e39fa7a6e))
- **console:** show relative "time ago" dates in Gestiones list ([4bafc99](https://github.com/fonoster/qcobro/commit/4bafc993c647673566150176225ad7bc0d99c4bd))
- **email-channel:** webapp — autopilot config + gestión email thread ([41e3041](https://github.com/fonoster/qcobro/commit/41e304128863339ff23bb965f5574e0f1dbac24e))
- **email:** bidirectional email channel end-to-end ([b49a442](https://github.com/fonoster/qcobro/commit/b49a442104841023f3507a6c33cf85dfe689bf12))
- **gestiones:** add voz IA channel webhook and rich detail panel ([824671f](https://github.com/fonoster/qcobro/commit/824671f0da22dcc9ec16a610618925f96e28d2c8))
- **gestiones:** channel-aware detail panel + refined list ([063d337](https://github.com/fonoster/qcobro/commit/063d3379eabd431b95035772ff523816f87a8398))
- **insight:** generate AI analysis for EMAIL gestiones from reply threads ([2d45dc3](https://github.com/fonoster/qcobro/commit/2d45dc3353d2923eaefba8ff4a80fbc4dd087053))
- **manual-outreach:** carteras reach-out modal + campaign-derived dispatch ([367db2d](https://github.com/fonoster/qcobro/commit/367db2d370c893317042b76239acb7d39c3e69f7))
- **portfolios:** portfolio management, status enums, currency, and row actions ([6b6bac9](https://github.com/fonoster/qcobro/commit/6b6bac914d85f5140da0abfaa84bd682686364e3))
- scaffold Qcobro app monorepo ([d5a7507](https://github.com/fonoster/qcobro/commit/d5a7507016d27cc2f76ece0c6aaeff33186d8da0))
- scaffold spec-driven monorepo foundation ([1a17d89](https://github.com/fonoster/qcobro/commit/1a17d89dffe686032caafe1c09be50053286e48b))
- **webapp:** add auth console UI (Group 6) ([718e04f](https://github.com/fonoster/qcobro/commit/718e04f483ab618c83daa74bfe8eefa9ed49a81e))
- **webapp:** add cartera and member count meta to workspace cards ([30be789](https://github.com/fonoster/qcobro/commit/30be789a0d90fa021bbbec34941eaee65eea9207))
- **webapp:** adopt Table V2 with selection, status pills, and i18n chrome ([d180cb2](https://github.com/fonoster/qcobro/commit/d180cb2ba88d149b9b637cfac683c29d5abc4e24))
- **webapp:** contact-verification screen ([a111a3b](https://github.com/fonoster/qcobro/commit/a111a3b86b0385fe203e4afcedad012bbda280bb))
- **webapp:** implement Pencil UI — login brand panel, workspace picker, sidebar redesign ([e34ef12](https://github.com/fonoster/qcobro/commit/e34ef123b68941a007304316f3c0135f50a69cbd))
- **webapp:** member-management actions UI ([4600361](https://github.com/fonoster/qcobro/commit/4600361a1410f23f1aeb0ef9a0d5a31412aa1798))
- **workspaces:** rename + console navigation (workspace-management) ([46acf86](https://github.com/fonoster/qcobro/commit/46acf86d32a09d3cf4474818f4950e35776bef01))
