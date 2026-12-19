# Asset build doc: custom-voice/flow

**Artifact:** `flow.png` (this folder)
**Used on:** `guides/custom-voice`
**Type:** flow
**Audience:** Customer: behavior only, no internals (see `docs-site/AGENTS.md`)
**Size:** `900 × 278`, exported at 2×
**Node id:** `HqFVE` (file: `designs/docs.pen`, Diagram Kit v2, see `images/ASSETS.md`)

> Don't edit the PNG. Change this spec and the design, then re-export node `HqFVE`.

## One message

A custom voice gets into QCobro in four steps: you record it and clone it with ElevenLabs, QCobro
enables it for your workspace, and you use it in an agent.

## Spec

```
Graba tu voz → ElevenLabs → QCobro → Úsala en un agente

white   mic         Graba tu voz         Audio limpio, 30 minutos o más
white   graphic_eq  ElevenLabs           Clona la voz
ink     Q mark      QCobro               Habilita la voz en tu espacio
violet  smart_toy   Úsala en un agente   Voz IA o voz pregrabada
```

## Re-export

Open `designs/docs.pen` in Nib, run `get_screenshot(id: "HqFVE", scale: 2)` and save the PNG as
`docs-site/images/custom-voice/flow.png`.
