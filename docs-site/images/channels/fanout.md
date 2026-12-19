# Asset build doc: channels/fanout

**Artifact:** `fanout.png` (this folder)
**Used on:** `concepts/channels`
**Type:** hub and spoke
**Audience:** Customer: behavior only, no internals (see `docs-site/AGENTS.md`)
**Size:** `900 × 516`, exported at 2×
**Node id:** `mqLe9` (file: `designs/docs.pen`, Diagram Kit v2, see `images/ASSETS.md`)

> Don't edit the PNG. Change this spec and the design, then re-export node `mqLe9`.

## One message

One QCobro reaches an account through whichever **channel** the chosen agent uses.

## Spec

```
QCobro (ink tile) "Un agente por canal, en el idioma de la cuenta"
  → violet  smart_toy   Voz IA          Una llamada que conversa
  → plum    graphic_eq  Voz pregrabada  Una llamada con un guion grabado
  → rust    sms         SMS             Un mensaje de texto
  → blue    mail        Correo          Un email
  → teal    chat        WhatsApp        Un mensaje de WhatsApp
```

## Re-export

Open `designs/docs.pen` in Nib, run `get_screenshot(id: "mqLe9", scale: 2)` and save the PNG as
`docs-site/images/channels/fanout.png`.
