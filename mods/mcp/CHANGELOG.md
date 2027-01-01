# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [6.5.0](https://github.com/fonoster/qcobro/compare/v6.4.2...v6.5.0) (2027-01-01)

**Note:** Version bump only for package @qcobro/mcp

## [6.4.2](https://github.com/fonoster/qcobro/compare/v6.4.1...v6.4.2) (2027-01-01)

**Note:** Version bump only for package @qcobro/mcp

# [6.4.0](https://github.com/fonoster/qcobro/compare/v6.3.0...v6.4.0) (2026-12-19)

**Note:** Version bump only for package @qcobro/mcp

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

**Note:** Version bump only for package @qcobro/mcp

# [4.7.0](https://github.com/fonoster/qcobro/compare/v4.6.1...v4.7.0) (2026-12-18)

**Note:** Version bump only for package @qcobro/mcp

## [4.6.1](https://github.com/fonoster/qcobro/compare/v4.6.0...v4.6.1) (2026-12-18)

**Note:** Version bump only for package @qcobro/mcp

# [4.5.0](https://github.com/fonoster/qcobro/compare/v4.4.1...v4.5.0) (2026-12-18)

### Features

- **portfolios:** track the principal each account still owes ([#282](https://github.com/fonoster/qcobro/issues/282)) ([3714ec5](https://github.com/fonoster/qcobro/commit/3714ec55e04e4ad1bda80d622587df17aa01789c)), closes [#277](https://github.com/fonoster/qcobro/issues/277)

## [4.4.1](https://github.com/fonoster/qcobro/compare/v4.4.0...v4.4.1) (2026-12-15)

**Note:** Version bump only for package @qcobro/mcp

# [4.4.0](https://github.com/fonoster/qcobro/compare/v4.3.1...v4.4.0) (2026-12-15)

**Note:** Version bump only for package @qcobro/mcp

## [4.3.1](https://github.com/fonoster/qcobro/compare/v4.3.0...v4.3.1) (2026-12-15)

**Note:** Version bump only for package @qcobro/mcp

# [4.3.0](https://github.com/fonoster/qcobro/compare/v4.2.1...v4.3.0) (2026-12-11)

**Note:** Version bump only for package @qcobro/mcp

## [4.2.1](https://github.com/fonoster/qcobro/compare/v4.2.0...v4.2.1) (2026-12-01)

**Note:** Version bump only for package @qcobro/mcp

# [4.2.0](https://github.com/fonoster/qcobro/compare/v4.1.6...v4.2.0) (2026-11-20)

**Note:** Version bump only for package @qcobro/mcp

## [4.1.6](https://github.com/fonoster/qcobro/compare/v4.1.5...v4.1.6) (2026-11-19)

**Note:** Version bump only for package @qcobro/mcp

## [4.1.5](https://github.com/fonoster/qcobro/compare/v4.1.4...v4.1.5) (2026-11-19)

**Note:** Version bump only for package @qcobro/mcp

## [4.1.4](https://github.com/fonoster/qcobro/compare/v4.1.3...v4.1.4) (2026-11-19)

**Note:** Version bump only for package @qcobro/mcp

## [4.1.3](https://github.com/fonoster/qcobro/compare/v4.1.2...v4.1.3) (2026-11-18)

**Note:** Version bump only for package @qcobro/mcp

## [4.1.2](https://github.com/fonoster/qcobro/compare/v4.1.1...v4.1.2) (2026-11-18)

**Note:** Version bump only for package @qcobro/mcp

# [4.1.0](https://github.com/fonoster/qcobro/compare/v4.0.0...v4.1.0) (2026-11-18)

**Note:** Version bump only for package @qcobro/mcp

# [4.0.0](https://github.com/fonoster/qcobro/compare/v3.2.0...v4.0.0) (2026-11-18)

**Note:** Version bump only for package @qcobro/mcp

## [3.1.1](https://github.com/fonoster/qcobro/compare/v3.1.0...v3.1.1) (2026-11-18)

**Note:** Version bump only for package @qcobro/mcp

# [3.1.0](https://github.com/fonoster/qcobro/compare/v3.0.0...v3.1.0) (2026-11-18)

**Note:** Version bump only for package @qcobro/mcp

# [3.0.0](https://github.com/fonoster/qcobro/compare/v2.2.0...v3.0.0) (2026-11-18)

### Features

- **sdk:** send exits and read recoveries from the SDK, ctl and MCP ([#218](https://github.com/fonoster/qcobro/issues/218)) ([bcf54d8](https://github.com/fonoster/qcobro/commit/bcf54d8a47fa5c4c346c64c0d2058213ec1dc0b4)), closes [#208](https://github.com/fonoster/qcobro/issues/208)

# [2.2.0](https://github.com/fonoster/qcobro/compare/v2.1.0...v2.2.0) (2026-11-18)

**Note:** Version bump only for package @qcobro/mcp

# [2.1.0](https://github.com/fonoster/qcobro/compare/v2.0.0...v2.1.0) (2026-11-18)

**Note:** Version bump only for package @qcobro/mcp

# [2.0.0](https://github.com/fonoster/qcobro/compare/v1.52.2...v2.0.0) (2026-11-18)

**Note:** Version bump only for package @qcobro/mcp

## [1.52.2](https://github.com/fonoster/qcobro/compare/v1.52.1...v1.52.2) (2026-09-28)

### Bug Fixes

- **build:** stop parallel package builds rewriting shared dist output ([#198](https://github.com/fonoster/qcobro/issues/198)) ([d1be2d7](https://github.com/fonoster/qcobro/commit/d1be2d7f24be2b69f547cb757cae4d7140a183a8)), closes [#196](https://github.com/fonoster/qcobro/issues/196)

## [1.52.1](https://github.com/fonoster/qcobro/compare/v1.52.0...v1.52.1) (2026-09-18)

**Note:** Version bump only for package @qcobro/mcp

# [1.52.0](https://github.com/fonoster/qcobro/compare/v1.51.0...v1.52.0) (2026-09-18)

**Note:** Version bump only for package @qcobro/mcp

# [1.51.0](https://github.com/fonoster/qcobro/compare/v1.50.2...v1.51.0) (2026-09-17)

**Note:** Version bump only for package @qcobro/mcp

## [1.50.2](https://github.com/fonoster/qcobro/compare/v1.50.1...v1.50.2) (2026-09-13)

**Note:** Version bump only for package @qcobro/mcp

## [1.50.1](https://github.com/fonoster/qcobro/compare/v1.50.0...v1.50.1) (2026-09-13)

**Note:** Version bump only for package @qcobro/mcp

# [1.49.0](https://github.com/fonoster/qcobro/compare/v1.48.2...v1.49.0) (2026-09-12)

**Note:** Version bump only for package @qcobro/mcp

# [1.48.0](https://github.com/fonoster/qcobro/compare/v1.47.0...v1.48.0) (2026-09-11)

**Note:** Version bump only for package @qcobro/mcp

# [1.47.0](https://github.com/fonoster/qcobro/compare/v1.46.1...v1.47.0) (2026-09-11)

**Note:** Version bump only for package @qcobro/mcp

## [1.46.1](https://github.com/fonoster/qcobro/compare/v1.46.0...v1.46.1) (2026-09-10)

**Note:** Version bump only for package @qcobro/mcp

# [1.46.0](https://github.com/fonoster/qcobro/compare/v1.45.2...v1.46.0) (2026-09-10)

**Note:** Version bump only for package @qcobro/mcp

## [1.45.2](https://github.com/fonoster/qcobro/compare/v1.45.1...v1.45.2) (2026-09-10)

**Note:** Version bump only for package @qcobro/mcp

## [1.45.1](https://github.com/fonoster/qcobro/compare/v1.45.0...v1.45.1) (2026-09-10)

**Note:** Version bump only for package @qcobro/mcp

# [1.45.0](https://github.com/fonoster/qcobro/compare/v1.44.0...v1.45.0) (2026-09-10)

**Note:** Version bump only for package @qcobro/mcp

# [1.44.0](https://github.com/fonoster/qcobro/compare/v1.43.0...v1.44.0) (2026-09-10)

**Note:** Version bump only for package @qcobro/mcp

# [1.43.0](https://github.com/fonoster/qcobro/compare/v1.42.2...v1.43.0) (2026-09-10)

**Note:** Version bump only for package @qcobro/mcp

## [1.42.2](https://github.com/fonoster/qcobro/compare/v1.42.1...v1.42.2) (2026-09-10)

**Note:** Version bump only for package @qcobro/mcp

# [1.41.0](https://github.com/fonoster/qcobro/compare/v1.40.1...v1.41.0) (2026-09-09)

**Note:** Version bump only for package @qcobro/mcp

## [1.40.1](https://github.com/fonoster/qcobro/compare/v1.40.0...v1.40.1) (2026-09-09)

**Note:** Version bump only for package @qcobro/mcp

## [1.39.3](https://github.com/fonoster/qcobro/compare/v1.39.2...v1.39.3) (2026-09-08)

**Note:** Version bump only for package @qcobro/mcp

## [1.39.2](https://github.com/fonoster/qcobro/compare/v1.39.1...v1.39.2) (2026-09-05)

**Note:** Version bump only for package @qcobro/mcp

## [1.39.1](https://github.com/fonoster/qcobro/compare/v1.39.0...v1.39.1) (2026-08-31)

**Note:** Version bump only for package @qcobro/mcp

# [1.39.0](https://github.com/fonoster/qcobro/compare/v1.38.2...v1.39.0) (2026-08-31)

**Note:** Version bump only for package @qcobro/mcp

## [1.38.2](https://github.com/fonoster/qcobro/compare/v1.38.1...v1.38.2) (2026-08-31)

**Note:** Version bump only for package @qcobro/mcp

## [1.38.1](https://github.com/fonoster/qcobro/compare/v1.38.0...v1.38.1) (2026-08-26)

**Note:** Version bump only for package @qcobro/mcp

# [1.38.0](https://github.com/fonoster/qcobro/compare/v1.37.0...v1.38.0) (2026-08-26)

**Note:** Version bump only for package @qcobro/mcp

## [1.36.2](https://github.com/fonoster/qcobro/compare/v1.36.1...v1.36.2) (2026-08-26)

**Note:** Version bump only for package @qcobro/mcp

# [1.36.0](https://github.com/fonoster/qcobro/compare/v1.35.2...v1.36.0) (2026-08-26)

**Note:** Version bump only for package @qcobro/mcp

## [1.35.1](https://github.com/fonoster/qcobro/compare/v1.35.0...v1.35.1) (2026-08-25)

**Note:** Version bump only for package @qcobro/mcp

# [1.35.0](https://github.com/fonoster/qcobro/compare/v1.34.4...v1.35.0) (2026-08-25)

**Note:** Version bump only for package @qcobro/mcp

## [1.34.4](https://github.com/fonoster/qcobro/compare/v1.34.3...v1.34.4) (2026-08-25)

**Note:** Version bump only for package @qcobro/mcp

## [1.34.3](https://github.com/fonoster/qcobro/compare/v1.34.2...v1.34.3) (2026-08-25)

**Note:** Version bump only for package @qcobro/mcp

## [1.34.1](https://github.com/fonoster/qcobro/compare/v1.34.0...v1.34.1) (2026-08-24)

**Note:** Version bump only for package @qcobro/mcp

# [1.34.0](https://github.com/fonoster/qcobro/compare/v1.33.0...v1.34.0) (2026-08-22)

**Note:** Version bump only for package @qcobro/mcp

# [1.33.0](https://github.com/fonoster/qcobro/compare/v1.32.4...v1.33.0) (2026-08-22)

**Note:** Version bump only for package @qcobro/mcp

## [1.32.4](https://github.com/fonoster/qcobro/compare/v1.32.3...v1.32.4) (2026-08-21)

**Note:** Version bump only for package @qcobro/mcp

## [1.32.3](https://github.com/fonoster/qcobro/compare/v1.32.2...v1.32.3) (2026-08-21)

**Note:** Version bump only for package @qcobro/mcp

## [1.32.2](https://github.com/fonoster/qcobro/compare/v1.32.1...v1.32.2) (2026-08-21)

**Note:** Version bump only for package @qcobro/mcp

# [1.32.0](https://github.com/fonoster/qcobro/compare/v1.31.0...v1.32.0) (2026-08-21)

**Note:** Version bump only for package @qcobro/mcp

# [1.31.0](https://github.com/fonoster/qcobro/compare/v1.30.1...v1.31.0) (2026-08-21)

**Note:** Version bump only for package @qcobro/mcp

# [1.30.0](https://github.com/fonoster/qcobro/compare/v1.29.3...v1.30.0) (2026-08-20)

**Note:** Version bump only for package @qcobro/mcp

## [1.29.1](https://github.com/fonoster/qcobro/compare/v1.29.0...v1.29.1) (2026-08-19)

**Note:** Version bump only for package @qcobro/mcp

# [1.29.0](https://github.com/fonoster/qcobro/compare/v1.28.2...v1.29.0) (2026-08-19)

**Note:** Version bump only for package @qcobro/mcp

## [1.28.2](https://github.com/fonoster/qcobro/compare/v1.28.1...v1.28.2) (2026-08-19)

**Note:** Version bump only for package @qcobro/mcp

## [1.28.1](https://github.com/fonoster/qcobro/compare/v1.28.0...v1.28.1) (2026-08-13)

**Note:** Version bump only for package @qcobro/mcp

# [1.28.0](https://github.com/fonoster/qcobro/compare/v1.27.1...v1.28.0) (2026-08-13)

**Note:** Version bump only for package @qcobro/mcp

## [1.27.1](https://github.com/fonoster/qcobro/compare/v1.27.0...v1.27.1) (2026-08-03)

**Note:** Version bump only for package @qcobro/mcp

# [1.27.0](https://github.com/fonoster/qcobro/compare/v1.26.0...v1.27.0) (2026-08-03)

**Note:** Version bump only for package @qcobro/mcp

# [1.26.0](https://github.com/fonoster/qcobro/compare/v1.25.0...v1.26.0) (2026-07-30)

**Note:** Version bump only for package @qcobro/mcp

# [1.25.0](https://github.com/fonoster/qcobro/compare/v1.24.1...v1.25.0) (2026-07-30)

### Features

- **ctl:** add @qcobro/ctl CLI mirroring @fonoster/ctl ([#76](https://github.com/fonoster/qcobro/issues/76)) ([9a89141](https://github.com/fonoster/qcobro/commit/9a891417d92486d1d6a696f72c18964827ead38a)), closes [#41](https://github.com/fonoster/qcobro/issues/41)

## [1.24.1](https://github.com/fonoster/qcobro/compare/v1.24.0...v1.24.1) (2026-07-30)

**Note:** Version bump only for package @qcobro/mcp

# [1.24.0](https://github.com/fonoster/qcobro/compare/v1.23.0...v1.24.0) (2026-07-29)

**Note:** Version bump only for package @qcobro/mcp

# [1.23.0](https://github.com/fonoster/qcobro/compare/v1.22.1...v1.23.0) (2026-07-28)

**Note:** Version bump only for package @qcobro/mcp

## [1.22.1](https://github.com/fonoster/qcobro/compare/v1.22.0...v1.22.1) (2026-07-28)

**Note:** Version bump only for package @qcobro/mcp

# [1.22.0](https://github.com/fonoster/qcobro/compare/v1.21.0...v1.22.0) (2026-07-16)

**Note:** Version bump only for package @qcobro/mcp

## [1.20.5](https://github.com/fonoster/qcobro/compare/v1.20.4...v1.20.5) (2026-07-16)

**Note:** Version bump only for package @qcobro/mcp

## [1.20.4](https://github.com/fonoster/qcobro/compare/v1.20.3...v1.20.4) (2026-07-16)

**Note:** Version bump only for package @qcobro/mcp

## [1.20.3](https://github.com/fonoster/qcobro/compare/v1.20.2...v1.20.3) (2026-07-16)

**Note:** Version bump only for package @qcobro/mcp

## [1.20.2](https://github.com/fonoster/qcobro/compare/v1.20.1...v1.20.2) (2026-07-16)

**Note:** Version bump only for package @qcobro/mcp

## [1.20.1](https://github.com/fonoster/qcobro/compare/v1.20.0...v1.20.1) (2026-07-16)

**Note:** Version bump only for package @qcobro/mcp

## [1.19.4](https://github.com/fonoster/qcobro/compare/v1.19.3...v1.19.4) (2026-07-14)

**Note:** Version bump only for package @qcobro/mcp

## [1.19.2](https://github.com/fonoster/qcobro/compare/v1.19.1...v1.19.2) (2026-07-13)

**Note:** Version bump only for package @qcobro/mcp

## [1.19.1](https://github.com/fonoster/qcobro/compare/v1.19.0...v1.19.1) (2026-07-13)

**Note:** Version bump only for package @qcobro/mcp

# [1.19.0](https://github.com/fonoster/qcobro/compare/v1.18.0...v1.19.0) (2026-07-13)

**Note:** Version bump only for package @qcobro/mcp

# [1.18.0](https://github.com/fonoster/qcobro/compare/v1.17.0...v1.18.0) (2026-07-13)

### Features

- **mcp:** add MCP server package for the QCobro API ([#38](https://github.com/fonoster/qcobro/issues/38)) ([baeeb10](https://github.com/fonoster/qcobro/commit/baeeb1029df4d02b49f5b4204500d0be8306391a)), closes [fonoster/qcobro#16](https://github.com/fonoster/qcobro/issues/16)
