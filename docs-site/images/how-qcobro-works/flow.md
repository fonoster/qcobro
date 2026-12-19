# Asset build doc: how-qcobro-works/flow

**Artifact:** `flow.png` (this folder)
**Used on:** `concepts/how-qcobro-works`
**Type:** flow
**Audience:** Customer: behavior only, no internals (see `docs-site/AGENTS.md`)
**Size:** `900 × 298`, exported at 2×
**Node id:** `fjsng` (file: `designs/docs.pen`, Diagram Kit v2, see `images/ASSETS.md`)

> Don't edit the PNG. Change this spec and the design, then re-export node `fjsng`.

## One message

QCobro takes a debt account from its cartera to a payment promise: you organize accounts in
carteras, define agents, contact accounts (by campaign or manually) over the channels, and each
attempt is a gestión with its analysis, which can start a payment promise.

## Spec

```
Carteras y cuentas → Agentes → Contacto → Canales → Resultado

teal    folder_open  Carteras y cuentas  Tus cuentas de deuda, por cliente
plum    smart_toy    Agentes             Qué decir y por qué canal
violet  campaign     Contacto            Una campaña agendada o manual
rust    forum        Canales             Voz, SMS, correo y WhatsApp, en su idioma
blue    call_log     Resultado           La gestión, su análisis y la promesa de pago
```

## Re-export

Open `designs/docs.pen` in Nib, run `get_screenshot(id: "fjsng", scale: 2)` and save the PNG as
`docs-site/images/how-qcobro-works/flow.png`.
