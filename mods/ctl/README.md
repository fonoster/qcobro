# ctl

Command-Line for QCobro

[![Version](https://img.shields.io/npm/v/@qcobro/ctl.svg)](https://npmjs.org/package/@qcobro/ctl)
[![License](https://img.shields.io/npm/l/@qcobro/ctl.svg)](https://github.com/fonoster/qcobro/blob/main/package.json)

Use this tool to manage your QCobro resources from the command line, without going through
the operator console: sync a portfolio, create an agent template, or configure an MCP client
like Claude Desktop to use [`@qcobro/mcp`](../mcp).

It's built on [`@qcobro/sdk`](../sdk), so every command talks to the same QCobro API the SDK
and the console use, with the same client-side input validation.

## Setup

Link a workspace before running any authenticated command. You'll need a workspace API key
(an `accessKeyId` + `accessKeySecret`) — create one from the QCobro console's API Keys page —
and the `accessKeyId` of the workspace that key acts in.

```sh-session
$ qcobro workspaces:login
```

<!-- toc -->

- [ctl](#ctl)
- [Usage](#usage)
- [Commands](#commands)
<!-- tocstop -->

# Usage

<!-- usage -->

```sh-session
$ npm install -g @qcobro/ctl
$ qcobro COMMAND
running command...
$ qcobro (--version)
@qcobro/ctl/2.2.0 darwin-arm64 node-v22.23.3
$ qcobro --help [COMMAND]
USAGE
  $ qcobro COMMAND
...
```

<!-- usagestop -->

# Commands

<!-- commands -->

- [`qcobro agents:create`](#qcobro-agentscreate)
- [`qcobro agents:eval`](#qcobro-agentseval)
- [`qcobro agents:preview`](#qcobro-agentspreview)
- [`qcobro agents:sync TEMPLATEID`](#qcobro-agentssync-templateid)
- [`qcobro mcp:configure`](#qcobro-mcpconfigure)
- [`qcobro portfolios:classify-exits`](#qcobro-portfoliosclassify-exits)
- [`qcobro portfolios:get ID`](#qcobro-portfoliosget-id)
- [`qcobro portfolios:list`](#qcobro-portfolioslist)
- [`qcobro portfolios:list-exits`](#qcobro-portfolioslist-exits)
- [`qcobro portfolios:sync`](#qcobro-portfoliossync)
- [`qcobro portfolios:update-account`](#qcobro-portfoliosupdate-account)
- [`qcobro recovery:breakdown`](#qcobro-recoverybreakdown)
- [`qcobro recovery:list`](#qcobro-recoverylist)
- [`qcobro recovery:summary`](#qcobro-recoverysummary)
- [`qcobro workspaces:active`](#qcobro-workspacesactive)
- [`qcobro workspaces:list`](#qcobro-workspaceslist)
- [`qcobro workspaces:login`](#qcobro-workspaceslogin)
- [`qcobro workspaces:logout WORKSPACEACCESSKEYID`](#qcobro-workspaceslogout-workspaceaccesskeyid)
- [`qcobro workspaces:use WORKSPACEACCESSKEYID`](#qcobro-workspacesuse-workspaceaccesskeyid)

## `qcobro agents:create`

create an agent template in the active workspace

```
USAGE
  $ qcobro agents:create --type VOICE_AI|VOICE_PRERECORDED|SMS|EMAIL|WHATSAPP --name <value> [--voice <value>]
    [--language <value>] [--system-prompt <value>] [--first-message <value>] [--script <value>] [--fonoster-app-name
    <value>] [--message-body <value>] [--sender-id <value>] [--subject <value>] [--max-replies <value>] [--template-name
    <value>]

FLAGS
  --first-message=<value>      opening line (VOICE_AI, optional)
  --fonoster-app-name=<value>  Fonoster application name (voice types)
  --language=<value>           language code (voice channel types)
  --max-replies=<value>        reply cap per gestión (EMAIL, WHATSAPP)
  --message-body=<value>       message text (SMS, EMAIL)
  --name=<value>               (required) template name
  --script=<value>             full TTS script (VOICE_PRERECORDED)
  --sender-id=<value>          sender identifier (SMS, optional)
  --subject=<value>            email subject (EMAIL)
  --system-prompt=<value>      AI persona/instructions (VOICE_AI, EMAIL, WHATSAPP)
  --template-name=<value>      Meta template name (WHATSAPP)
  --type=<option>              (required) agent channel type
                               <options: VOICE_AI|VOICE_PRERECORDED|SMS|EMAIL|WHATSAPP>
  --voice=<value>              voice identifier (voice channel types)

DESCRIPTION
  create an agent template in the active workspace

EXAMPLES
  $ qcobro agents:create --type VOICE_AI --name "Cobranza suave" --voice sofia --system-prompt "Sé amable y directo." --language es

  $ qcobro agents:create --type SMS --name "Recordatorio" --message-body "Hola {{firstName}}, tienes un saldo pendiente."
```

## `qcobro agents:eval`

evaluate a VOICE_AI/EMAIL/WHATSAPP agent's conversation logic — either an existing template plus a scenarios file, or a standalone YAML eval template (agent definition plus its own embedded scenarios) that is never created. Streams each turn's result as it happens, then a final pass/fail summary; exits non-zero when the run fails. Use --format to pick the output (text stream, JSONL, or an html/pdf report) and --output to write it to a file. For a static SMS/VOICE_PRERECORDED render (no conversation), use `agents:preview` instead.

```
USAGE
  $ qcobro agents:eval [--template-id <value>] [--scenarios <value>] [--file <value>] [--format
    text|json|html|pdf] [--output <value>] [--title <value>]

FLAGS
  --file=<value>         path to a standalone YAML eval template (agent definition + embedded scenarios)
  --format=<option>      [default: text] text = human-readable stream (default); json = JSONL of raw events; html/pdf =
                         a self-contained evaluation report (requires --output)
                         <options: text|json|html|pdf>
  --output=<value>       write output to this file instead of stdout (required for html/pdf)
  --scenarios=<value>    path to a YAML file with the scenarios to run (used with --template-id)
  --template-id=<value>  an existing agent template id
  --title=<value>        report title for --format html/pdf (default is generic; pass a client name at run time if you
                         want one)

DESCRIPTION
  evaluate a VOICE_AI/EMAIL/WHATSAPP agent's conversation logic — either an existing template plus a scenarios file, or
  a standalone YAML eval template (agent definition plus its own embedded scenarios) that is never created. Streams each
  turn's result as it happens, then a final pass/fail summary; exits non-zero when the run fails. Use --format to pick
  the output (text stream, JSONL, or an html/pdf report) and --output to write it to a file. For a static
  SMS/VOICE_PRERECORDED render (no conversation), use `agents:preview` instead.

EXAMPLES
  $ qcobro agents:eval --template-id <id> --scenarios scenarios.yaml

  $ qcobro agents:eval --file eval-template.yaml

  $ qcobro agents:eval --file eval-template.yaml --format json --output run.json

  $ qcobro agents:eval --file eval-template.yaml --format pdf --output report.pdf
```

## `qcobro agents:preview`

render an SMS/VOICE_PRERECORDED agent template's message body or script against a sample account — no conversation, no streaming. Accepts an existing template id or a standalone YAML definition. For VOICE_AI/EMAIL/WHATSAPP, use `agents:eval` instead.

```
USAGE
  $ qcobro agents:preview --account <value> [--template-id <value>] [--file <value>]

FLAGS
  --account=<value>      (required) path to a JSON file with the sample account fields
  --file=<value>         path to a standalone YAML SMS/VOICE_PRERECORDED definition
  --template-id=<value>  an existing agent template id

DESCRIPTION
  render an SMS/VOICE_PRERECORDED agent template's message body or script against a sample account — no conversation, no
  streaming. Accepts an existing template id or a standalone YAML definition. For VOICE_AI/EMAIL/WHATSAPP, use
  `agents:eval` instead.

EXAMPLES
  $ qcobro agents:preview --template-id <id> --account account.json

  $ qcobro agents:preview --file sms-draft.yaml --account account.json
```

## `qcobro agents:sync TEMPLATEID`

re-attempt an agent template's Fonoster sync and report the resulting status. This validates the template's configuration and its sync with Fonoster — it does not test conversation behavior (see `agents:eval` for that). Only VOICE_AI templates sync with Fonoster; other channel types are a no-op that leaves the template unchanged.

```
USAGE
  $ qcobro agents:sync TEMPLATEID

ARGUMENTS
  TEMPLATEID  the agent template id

DESCRIPTION
  re-attempt an agent template's Fonoster sync and report the resulting status. This validates the template's
  configuration and its sync with Fonoster — it does not test conversation behavior (see `agents:eval` for that). Only
  VOICE_AI templates sync with Fonoster; other channel types are a no-op that leaves the template unchanged.

EXAMPLES
  $ qcobro agents:sync <templateId>
```

## `qcobro mcp:configure`

configure an MCP client to use @qcobro/mcp

```
USAGE
  $ qcobro mcp:configure [-c claude] [--url <value>] [--access-key-id <value>] [--access-key-secret <value>]
    [--workspace <value>]

FLAGS
  -c, --client=<option>            [default: claude] MCP client to configure
                                   <options: claude>
      --access-key-id=<value>      workspace API key id (overrides active workspace)
      --access-key-secret=<value>  workspace API key secret (overrides active workspace)
      --url=<value>                [default: https://api.qcobro.com] QCobro API base URL
      --workspace=<value>          workspace to act in, its accessKeyId (overrides active workspace)

DESCRIPTION
  configure an MCP client to use @qcobro/mcp

EXAMPLES
  $ qcobro mcp:configure

  $ qcobro mcp:configure --client claude

  $ qcobro mcp:configure --access-key-id <id> --access-key-secret <secret> --workspace <workspaceAccessKeyId>
```

## `qcobro portfolios:classify-exits`

assign a reason to exits recorded as UNKNOWN, from a JSON file

```
USAGE
  $ qcobro portfolios:classify-exits --portfolio-id <value> --file <value>

FLAGS
  --file=<value>          (required) path to a JSON file containing an array of { externalId, reason,
                          missedInstallments, termsAmount } (the last two only for CAUGHT_UP and PAID_OFF)
  --portfolio-id=<value>  (required) the portfolio id

DESCRIPTION
  assign a reason to exits recorded as UNKNOWN, from a JSON file

EXAMPLES
  $ qcobro portfolios:classify-exits --portfolio-id <id> --file classify.json
```

## `qcobro portfolios:get ID`

display a single portfolio

```
USAGE
  $ qcobro portfolios:get ID

ARGUMENTS
  ID  the portfolio id

DESCRIPTION
  display a single portfolio

EXAMPLES
  $ qcobro portfolios:get <id>
```

## `qcobro portfolios:list`

display the active workspace's portfolios

```
USAGE
  $ qcobro portfolios:list [--include-archived]

FLAGS
  --include-archived  include archived portfolios

DESCRIPTION
  display the active workspace's portfolios

EXAMPLES
  $ qcobro portfolios:list

  $ qcobro portfolios:list --include-archived
```

## `qcobro portfolios:list-exits`

display the accounts that left a portfolio and have not come back

```
USAGE
  $ qcobro portfolios:list-exits --portfolio-id <value> [--reason CAUGHT_UP|PAID_OFF|WRITTEN_OFF|OTHER|UNKNOWN] [--limit
    <value>] [--offset <value>]

FLAGS
  --limit=<value>         [default: 50] rows per page
  --offset=<value>        rows to skip
  --portfolio-id=<value>  (required) the portfolio id
  --reason=<option>       only exits with this reason
                          <options: CAUGHT_UP|PAID_OFF|WRITTEN_OFF|OTHER|UNKNOWN>

DESCRIPTION
  display the accounts that left a portfolio and have not come back

EXAMPLES
  $ qcobro portfolios:list-exits --portfolio-id <id>

  $ qcobro portfolios:list-exits --portfolio-id <id> --reason UNKNOWN
```

## `qcobro portfolios:sync`

synchronize a portfolio from a JSON file

```
USAGE
  $ qcobro portfolios:sync --portfolio-id <value> [--missing-accounts REMOVE|KEEP] [--file <value>] [--payments
    <value>] [--dry-run] [--json] [--exits <value>] [--mode APPEND_ONLY|UPDATE_EXISTING|REPLACE]

FLAGS
  --dry-run                    with --missing-accounts: check and count, save nothing
  --exits=<value>              path to a JSON file containing an array of { externalId, reason, missedInstallments,
                               termsAmount } (the last two only for CAUGHT_UP and PAID_OFF)
  --file=<value>               path to a JSON file: an array of account entries with --missing-accounts, of account rows
                               without it
  --json                       with --missing-accounts: print the raw result
  --missing-accounts=<option>  send the file to portfolios.sync; what happens to the accounts in the portfolio the file
                               doesn't name: REMOVE takes them out, KEEP leaves them
                               <options: REMOVE|KEEP>
  --mode=<option>              merge strategy, without --missing-accounts (default APPEND_ONLY)
                               <options: APPEND_ONLY|UPDATE_EXISTING|REPLACE>
  --payments=<value>           with --missing-accounts: path to a JSON file, an array of { externalId, paymentId, date,
                               amount } or { externalId, paymentId, voided: true }
  --portfolio-id=<value>       (required) the portfolio id

DESCRIPTION
  synchronize a portfolio from a JSON file

  With --missing-accounts, the file holds one entry per account with its status, sent to
  portfolios.sync, and --payments adds the payments of the last 30 days. Exit codes: 0 everything
  was saved; 1 the call failed and nothing was saved; 3 saved, with rejected entries or a
  VALUE_DROPPED or LARGE_REMOVAL warning.

  Without it, the file holds account rows, merged with --mode, and --exits records accounts that left.

EXAMPLES
  $ qcobro portfolios:sync --portfolio-id <id> --missing-accounts REMOVE --file accounts.json

  $ qcobro portfolios:sync --portfolio-id <id> --missing-accounts REMOVE --file accounts.json --payments payments.json

  $ qcobro portfolios:sync --portfolio-id <id> --missing-accounts KEEP --file accounts.json --dry-run --json

  $ qcobro portfolios:sync --portfolio-id <id> --file rows.json --mode APPEND_ONLY

  $ qcobro portfolios:sync --portfolio-id <id> --file rows.json --exits exits.json --mode REPLACE
```

## `qcobro portfolios:update-account`

correct one account's name, phone or email by hand; the flags left out are unchanged

```
USAGE
  $ qcobro portfolios:update-account --portfolio-id <value> --external-id <value> [--full-name <value>] [--phone <value>]
    [--email <value>]

FLAGS
  --email=<value>         the new email
  --external-id=<value>   (required) the account's externalId
  --full-name=<value>     the new name
  --phone=<value>         the new phone, with country code (E.164)
  --portfolio-id=<value>  (required) the portfolio id

DESCRIPTION
  correct one account's name, phone or email by hand; the flags left out are unchanged

EXAMPLES
  $ qcobro portfolios:update-account --portfolio-id <id> --external-id PR-000123 --phone +18095550188
```

## `qcobro recovery:breakdown`

break down the amount recovered in a period

```
USAGE
  $ qcobro recovery:breakdown --by CAMPAIGN|CHANNEL|OUTCOME|DAYS_SINCE_TOUCH --from <value> --to <value> [--portfolio-id
    <value>]

FLAGS
  --by=<option>           (required) dimension to group by
                          <options: CAMPAIGN|CHANNEL|OUTCOME|DAYS_SINCE_TOUCH>
  --from=<value>          (required) start date, inclusive (YYYY-MM-DD)
  --portfolio-id=<value>  limit to one portfolio
  --to=<value>            (required) end date, inclusive (YYYY-MM-DD)

DESCRIPTION
  break down the amount recovered in a period

EXAMPLES
  $ qcobro recovery:breakdown --by CHANNEL --from 2026-10-01 --to 2026-10-31

  $ qcobro recovery:breakdown --by CAMPAIGN --from 2026-10-01 --to 2026-10-31 --portfolio-id <id>
```

## `qcobro recovery:list`

list the recoveries detected in a period

```
USAGE
  $ qcobro recovery:list --from <value> --to <value> [--portfolio-id <value>] [--kind PARTIAL|CAUGHT_UP|PAID_OFF]
    [--has-gestion] [--limit <value>] [--offset <value>]

FLAGS
  --from=<value>          (required) start date, inclusive (YYYY-MM-DD)
  --[no-]has-gestion      only recoveries with (or, with --no-has-gestion, without) a gestión
  --kind=<option>         only recoveries of this kind
                          <options: PARTIAL|CAUGHT_UP|PAID_OFF>
  --limit=<value>         [default: 50] rows per page
  --offset=<value>        rows to skip
  --portfolio-id=<value>  limit to one portfolio
  --to=<value>            (required) end date, inclusive (YYYY-MM-DD)

DESCRIPTION
  list the recoveries detected in a period

EXAMPLES
  $ qcobro recovery:list --from 2026-10-01 --to 2026-10-31

  $ qcobro recovery:list --from 2026-10-01 --to 2026-10-31 --kind CAUGHT_UP --no-has-gestion
```

## `qcobro recovery:summary`

display the amount recovered in a period

```
USAGE
  $ qcobro recovery:summary --from <value> --to <value> [--portfolio-id <value>]

FLAGS
  --from=<value>          (required) start date, inclusive (YYYY-MM-DD)
  --portfolio-id=<value>  limit to one portfolio
  --to=<value>            (required) end date, inclusive (YYYY-MM-DD)

DESCRIPTION
  display the amount recovered in a period

EXAMPLES
  $ qcobro recovery:summary --from 2026-10-01 --to 2026-10-31

  $ qcobro recovery:summary --from 2026-10-01 --to 2026-10-31 --portfolio-id <id>
```

## `qcobro workspaces:active`

display the active QCobro workspace

```
USAGE
  $ qcobro workspaces:active

DESCRIPTION
  display the active QCobro workspace

EXAMPLES
  $ qcobro workspaces:active
```

## `qcobro workspaces:list`

display all linked QCobro workspaces

```
USAGE
  $ qcobro workspaces:list

DESCRIPTION
  display all linked QCobro workspaces

EXAMPLES
  $ qcobro workspaces:list
```

## `qcobro workspaces:login`

link a QCobro workspace to the local environment

```
USAGE
  $ qcobro workspaces:login

DESCRIPTION
  link a QCobro workspace to the local environment

EXAMPLES
  $ qcobro workspaces:login
```

## `qcobro workspaces:logout WORKSPACEACCESSKEYID`

unlink a QCobro workspace from the local environment

```
USAGE
  $ qcobro workspaces:logout WORKSPACEACCESSKEYID

ARGUMENTS
  WORKSPACEACCESSKEYID  the workspace to unlink (its accessKeyId)

DESCRIPTION
  unlink a QCobro workspace from the local environment

EXAMPLES
  $ qcobro workspaces:logout WO6ueex0qan9ojhf820wgiae3qi5luy08y
```

## `qcobro workspaces:use WORKSPACEACCESSKEYID`

set a linked workspace as the active one

```
USAGE
  $ qcobro workspaces:use WORKSPACEACCESSKEYID

ARGUMENTS
  WORKSPACEACCESSKEYID  the workspace to activate (its accessKeyId)

DESCRIPTION
  set a linked workspace as the active one

EXAMPLES
  $ qcobro workspaces:use WO6ueex0qan9ojhf820wgiae3qi5luy08y
```

<!-- commandsstop -->
