# Console overlays: what uses a drawer, what uses a dialog

Inventory of every overlay in `mods/webapp`, taken on 2026-12-18. Update the row when
an overlay changes. The rule itself lives in `AGENTS.md` (Conventions); this page records where
the console stands against it.

## The rule

- **Drawer**: working on a record. Row details, and long or sectioned create/edit forms.
- **Dialog**: a short interruption. Confirmations, typed deletes, one-time secrets, pickers,
  short creates of up to four fields, step flows.

## Drawers

| Overlay                          | Opens from                | Width | Content        | Fits the rule                         |
| :------------------------------- | :------------------------ | ----: | :------------- | :------------------------------------ |
| New campaign                     | Campañas                  |   560 | Long form      | Yes                                   |
| Edit campaign                    | Campañas, campaign detail |   560 | Long form      | Yes                                   |
| Gestión detail                   | Gestiones                 |   560 | Record details | Yes                                   |
| Account detail                   | Cartera detail            |   480 | Record details | Yes                                   |
| Edit contact                     | Cartera detail            |   480 | 3 fields       | Unclear: edits a record, but is short |
| WhatsApp integration             | Integraciones             |   560 | Record details | Yes                                   |
| Create/edit agent, every channel | Agentes, agent detail     |   600 | Long form      | Yes                                   |

## Dialogs

| Overlay                           | Opens from               | Width | Content                       | Fits the rule |
| :-------------------------------- | :----------------------- | ----: | :---------------------------- | :------------ |
| Choose a cartera to import into   | Panel, "Importar CSV"    |   520 | 1 field                       | Yes           |
| Choose channel                    | Agentes                  |   520 | Picker                        | Yes           |
| Archive agent                     | Agentes                  |   520 | Confirmation                  | Yes           |
| New cartera, edit cartera         | Carteras                 |   520 | 1–2 fields                    | Yes           |
| Import CSV                        | Carteras, cartera detail |   560 | Step flow                     | Yes           |
| Remove account                    | Cartera detail           |   520 | Reason and up to 2 fields     | Yes           |
| Contact manually (one, several)   | Cartera detail           |   520 | Agent, plus a message for one | Yes           |
| Follow up                         | Promesas de pago         |   520 | 1 field                       | Yes           |
| Create workspace                  | Espacios                 |   560 | 4 fields                      | Yes           |
| Invite member                     | Equipo                   |   480 | 2 fields                      | Yes           |
| Confirm a member change           | Equipo                   |   440 | Confirmation                  | Yes           |
| Create API key                    | Claves de API            |   480 | 1 field                       | Yes           |
| Show secret                       | Claves de API            |   560 | One-time secret               | Yes           |
| Regenerate API key                | Claves de API            |   480 | Confirmation                  | Yes           |
| Manage plan                       | Facturación              |   880 | Picker                        | Yes           |
| Delete cartera, campaign, API key | Their lists              |   480 | Typed delete                  | Yes           |
| Delete workspace                  | Configuración            |   480 | Typed delete                  | Yes           |
| Delete account                    | Mi perfil                |   480 | Typed delete                  | Yes           |

## What makes them feel inconsistent

1. **Six widths.** Dialogs use 440, 480, 520, 560 and 880; drawers use 480, 560 and 600.
2. **Keyboard focus.** `Dialog` and `Drawer` close on Escape but do not move focus in, keep it
   in, or return it on close. Fonoster's use Radix, which does. The Radix packages are in
   `package.json` but nothing in `src/` imports them.
3. **Names.** Several components called `*Modal` render a `Dialog`, and `CreateAgentTemplateModal`
   and `EditAgentTemplateModal` render a `Drawer`.

## How Fonoster does it

Fonoster puts almost every resource form in a drawer, including ones with one or two fields
(ACLs, secrets, vendor keys). Dialogs are for confirmations, secrets, money, and short creates
such as an agent, an app, an API key or an invitation. Each record type keeps one container.

## Decided

- 2026-12-18: every agent form, create and edit, opens in a drawer, whatever the channel.

## Proposed (not decided)

- Portal del Gestor (designed, not built): closing a gestión moves from a 920 dialog to the same
  600 drawer, because it is a long form about one record.
- Edit contact stays a drawer, because the account's details already open in one.
- Widths: dialogs 480 or 560, with 880 only for the plan picker; drawers 480 or 560.
- `Dialog` and `Drawer` move onto `@radix-ui/react-dialog`.
