# Asset build doc: campaigns-engine/flow

**Artifact:** `flow.png` (this folder)
**Used on:** `concepts/campaigns-engine`
**Type:** flow
**Audience:** Customer: behavior only, no internals (see `docs-site/AGENTS.md`)
**Size:** `900 × 278`, exported at 2×
**Node id:** `bDSCq` (file: `designs/docs.pen`, Diagram Kit v2, see `images/ASSETS.md`)

> Don't edit the PNG. Change this spec and the design, then re-export node `bDSCq`.

## One message

How QCobro decides whom to contact and when: an **active campaign** runs within its **rules**
(days, hours, date range, attempt caps), makes a **contact** inside those rules and the workspace
timezone, and records each attempt as a **gestión**, counted once.

## Spec

```
Campaña activa → Reglas → Contacto → Gestión

violet  campaign         Campaña activa  Programada sobre tus carteras
white   tune             Reglas          Días, horario, fechas y topes de intentos
rust    phone_forwarded  Contacto        En la zona horaria del espacio
blue    call_log         Gestión         Cada intento, una sola vez, con su resultado
```

## Re-export

Open `designs/docs.pen` in Nib, run `get_screenshot(id: "bDSCq", scale: 2)` and save the PNG as
`docs-site/images/campaigns-engine/flow.png`.
