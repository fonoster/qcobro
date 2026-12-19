## Why

Problems that stop outreach are found late. On 2026-12-18 calls failed for hours because Fonoster's
credits ran out and because the ElevenLabs account was unpaid, and nothing said so. The operator of
the deployment needs to see its state at a glance, and a mark when something is wrong.

## What Changes

- `GET /api/ops/metrics`: one read-only snapshot of every workspace together, with the open alerts.
  Off by default, behind its own bearer token.
- `ops/widgets`: a macOS menu bar widget (SwiftBar) that reads it every 5 minutes, modeled on
  Fonoster's. It isn't part of the product: customers never see it.

## Capabilities

### New Capabilities

- `ops-metrics`: the snapshot, its alerts and who may read it.

## Impact

- New optional `ops` section in `qcobro.json`. Nothing changes without it.
- No migration. Reads only.
- The design is `designs/widget.pen`.
