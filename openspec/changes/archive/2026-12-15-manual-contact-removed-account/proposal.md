## Why

Campaigns contact only active accounts, but manual and bulk contact didn't check: an account that
left its portfolio after the page loaded, or after it was ticked, was still contacted.

## What Changes

- `outreach.dispatch` answers `CONFLICT` for an account that is no longer in its portfolio, before
  any provider call.
- Bulk contact skips those accounts and contacts the rest.

## Capabilities

### Modified Capabilities

- `web-console`: manual and bulk contact of an account that left its portfolio.

## Impact

- `outreach.dispatch` (tRPC), the two contact dialogs. No schema or configuration change.
