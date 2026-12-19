## Why

The detail views were hard to read: a campaign and an agent spread small settings over several
panels in two columns, the account drawer showed four values and an empty panel, and Integraciones
put the WhatsApp credentials form on the page itself.

## What Changes

- Campaign detail, agent detail and the agent preview stack full-width sections in one column. The
  first card holds the main information, with the small settings on one line under it.
- An agent's prompt comes right after that card, cut at a fixed height with "Ver todo".
- The account drawer adds the last payment, the last gestión, the installments, and the actions to
  contact the person or edit their contact.
- Integraciones lists integrations, one row each. WhatsApp connects and is managed in a drawer.
- The sign-in pages show the logo inside the card, over the website's sound-wave Q in a neutral tone.
- The drawer reserves the place for connecting with Meta (Embedded Signup), disabled for now.

## Capabilities

### Modified Capabilities

- `web-console`: campaign detail, agent detail, account detail and sign-in pages.
- `workspace-integrations`: the Integraciones page.

## Impact

Console only. No API, schema or configuration change.
