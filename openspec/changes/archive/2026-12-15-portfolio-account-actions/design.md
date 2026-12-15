## Decisions

- **Record the file's value, not a "corrected" flag.** With only a flag, either the file could never
  fix a corrected field again, or the next sync would undo the correction. Recording what the file
  had tells an old value sent again from a new one. A key that is present marks the correction, also
  when its value is null: the file had none.
- **An empty value in the file keeps the correction.** Files often omit a column; that is not the
  client asking to erase a phone.
- **`updateAccount` is not a sync.** It doesn't touch the account's `lastSyncedAt`, where the next
  recovery's gestiones are counted from. It takes the sync's lock on the portfolio row before reading
  the account, so the two can't overwrite each other.
- **Removal reuses `syncAccounts` with one exit.** It already archives, records the recovery and
  settles the promises. For removals the client's file wins: a later file that lists the account
  brings it back, and the dialog says so.
- **Search is a filter over one portfolio's rows**, with built-in functions and no index or extension.
  The phone is matched only when the whole text could be a phone, or the "1" of "LN-1" would match
  nearly every number.

## Risks

- Someone removed as Al día who is still in the client's next file returns to the portfolio, and the
  recorded payment can count again when they leave for good.
- Rolling back to the previous image leaves the column unused: the next sync overwrites corrections.
