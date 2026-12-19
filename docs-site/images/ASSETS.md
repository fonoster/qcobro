# Docs assets ledger

Every committed docs asset, its source-of-truth build doc, and the design node it
exports from. This is the index for **consistency** (everything is built from the same
Diagram Kit) and **scale** (a rebrand walks this table and re-exports each node).

The rendered images are **artifacts** — never hand-edit them. Edit the build doc / kit,
then re-export the node id.

## What Mintlify will actually serve

Only some file types are published as downloadable assets on our plan: images, `.mp4` /
`.webm`, `.mp3` / `.wav`, `.json`, `.yaml`, `.css`, `.js`, and fonts. **`.csv`, `.pdf`,
`.txt`, `.xml` and `.zip` are Enterprise-only** — committing one and linking to it builds
fine and then 404s with `Asset not found` in production, with nothing failing in between.

So don't ship a downloadable sample file. Inline the sample in the page (a code block, in an
`<Accordion>` if it's long) so readers copy it out instead of downloading it. An
`ejemplo-cuentas.csv` under `docs-site/files/` was removed for exactly this reason.

## Diagram Kit

Shared, token-bound components live in `designs/docs.pen`, frame **`Diagram Kit`** (`dkktQ`).
All diagram color comes from `dgm-*` variables — change a token to re-skin every asset.

**Current version:** v2. It uses the console's own look: the quick-link tiles from the Panel, the
same icon and color per channel, Poppins at 400 and 500, and the Q mark.

| Token group   | Variables                                                                     |
| :------------ | :---------------------------------------------------------------------------- |
| Text          | `dgm-ink` `dgm-muted` `dgm-on-ink` `dgm-on-ink-muted`                         |
| Surfaces      | `dgm-canvas` `dgm-surface` `dgm-border`                                       |
| Accents       | `dgm-violet` `dgm-plum` `dgm-rust` `dgm-teal` `dgm-blue`, each with its `-fg` |
| Connectors    | `dgm-edge` `dgm-edge-input`                                                   |
| Type and form | `dgm-font` `dgm-mono` `dgm-radius` `dgm-pill`                                 |

| Piece               | Meaning                                                                      |
| :------------------ | :--------------------------------------------------------------------------- |
| Ink tile with the Q | QCobro itself, or one of its packages                                        |
| White tile          | The customer's side, or a third party                                        |
| Color tile or row   | A step or a channel. Channels always use their console color and icon        |
| Arrow with a pill   | What passes from one step to the next. Gray (`dgm-edge-input`) = credentials |

Channels: Voz IA violet `smart_toy`, Voz pregrabada plum `graphic_eq`, SMS rust `sms`, Correo blue
`mail`, WhatsApp teal `chat` (`mods/webapp/src/lib/channelIcon.ts`).

Rules: diagrams 900 px wide (the docs show them at about 700), as tall as the content needs, 24 px
margin; no title or caption inside the
image (the page's `Frame` has them); text at 15 px or more; the Q mark is ink or white, never green.

## Assets

All assets are **hosted-product, customer-facing** — no internals, infra, or config files
(see `../AGENTS.md`).

| Slug                           | Type                   | Audience            | Preset   | Page                        | Node     | Kit | Build doc                      |
| :----------------------------- | :--------------------- | :------------------ | :------- | :-------------------------- | :------- | :-- | :----------------------------- |
| `sdk-overview/architecture`    | diagram (architecture) | customer / SDK      | 900×494  | `sdk/overview`              | `H9oQOa` | v2  | `sdk-overview/architecture.md` |
| `mcp-overview/overview`        | diagram (architecture) | customer / MCP      | 900×494  | `mcp/overview`              | `knSrg`  | v2  | `mcp-overview/overview.md`     |
| `how-qcobro-works/flow`        | diagram (flow)         | customer            | 900×298  | `concepts/how-qcobro-works` | `fjsng`  | v2  | `how-qcobro-works/flow.md`     |
| `campaigns-engine/flow`        | diagram (flow)         | customer            | 900×278  | `concepts/campaigns-engine` | `bDSCq`  | v2  | `campaigns-engine/flow.md`     |
| `channels/fanout`              | diagram (hub-spoke)    | customer            | 900×516  | `concepts/channels`         | `mqLe9`  | v2  | `channels/fanout.md`           |
| `home/hero`                    | illustration (brand)   | customer            | 1200×552 | `index`                     | `r0KBNV` | v2  | `home/hero.md`                 |
| `guides/portfolios/list`       | screenshot (console)   | customer / operator | 1440×720 | `guides/portfolios`         | console  | —   | —                              |
| `guides/import-accounts/modal` | screenshot (console)   | customer / operator | modal    | `guides/import-accounts`    | console  | —   | —                              |
| `custom-voice/flow`            | diagram (flow)         | customer / operator | 900×278  | `guides/custom-voice`       | `HqFVE`  | v2  | `custom-voice/flow.md`         |
| `guides/agent-templates/list`  | screenshot (console)   | customer / operator | 1440×720 | `guides/agent-templates`    | console  | —   | —                              |
| `guides/campaigns/list`        | screenshot (console)   | customer / operator | 1440×720 | `guides/campaigns`          | console  | —   | —                              |
| `guides/payment-promises/list` | screenshot (console)   | customer / operator | 1440×720 | `guides/payment-promises`   | console  | —   | —                              |
| `guides/ai-insights/detail`    | screenshot (console)   | customer / operator | panel    | `guides/ai-insights`        | console  | —   | —                              |

Screenshots (Node `console`) are captured from the running console, not exported from a design
file (the designs show columns the console doesn't have). In the dev container, sign in to the
seeded demo workspace (`demo@qcobro.com`, Créditos Demo) in light mode, dismiss the early-access
notice, and capture with Playwright at `deviceScaleFactor: 2`: list pages at a 1440×720 viewport;
`import-accounts/modal` as the Importar cuentas dialog element over the cartera, with a CSV
selected and Salen de la cartera chosen; `ai-insights/detail` as the side panel opened from Gestiones on the Voz IA gestión with
a payment promise (1440×1390 viewport so the panel shows whole). Save each as its slug.

## Rebrand at scale

1. Change a `dgm-*` token once in `designs/qcobro.lib.pen`, or a tile in
   `designs/docs.pen`.
2. Every diagram picks up the token. The tiles are plain frames, so a change in shape is made in
   each one.
3. Re-export each asset's node id (column above) with Nib's `get_screenshot` at `scale: 2`, and
   save it as its slug. (No standalone CLI — this is an agent/MCP step.)
