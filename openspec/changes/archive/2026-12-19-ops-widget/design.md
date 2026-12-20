## Decisions

- **One endpoint.** Fonoster has two because interop alerts come from another source. Here the alerts
  come from the same database as the numbers.
- **Alerts are computed on read, not stored.** Each lasts as long as its cause, so there is nothing to
  resolve. Muting one is a preference of the person, kept on their computer.
- **The app's own database connection.** Fonoster's ops reads four databases it doesn't own, so it uses
  a separate role. QCobro reads its own tables through the Prisma client it already has.
- **Recuperado uses `readPayments`**, the console's rule, so both show the same amount.
- **Workspaces have no names here.** Names live in Identity, which can't list every workspace. An alert
  names the campaign or the portfolio, and a failed payment shows the workspace's reference.

## Risks

- The alert thresholds are a first guess. "Channel failing" may open on a normal hour of unanswered
  calls; they are constants in `opsAlerts.ts`, to tune with real traffic.
- The 14-day series scans `account_contact_logs` by `contactedAt` alone, which has no index. It runs
  once every 5 minutes; add the index if it gets slow.
