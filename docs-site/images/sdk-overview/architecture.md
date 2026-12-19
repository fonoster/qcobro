# Asset build doc: sdk-overview/architecture

**Artifact:** `architecture.png` (this folder)
**Used on:** `sdk/overview`
**Type:** architecture
**Audience:** Customer: behavior only, no internals (see `docs-site/AGENTS.md`)
**Size:** `900 × 494`, exported at 2×
**Node id:** `H9oQOa` (file: `designs/docs.pen`, Diagram Kit v2, see `images/ASSETS.md`)

> Don't edit the PNG. Change this spec and the design, then re-export node `H9oQOa`.

## One message

`@qcobro/sdk` is a typed client over the QCobro API: your code calls the SDK, and the SDK
authenticates and calls the same API the console uses.

## Sources (ground truth)

- `mods/sdk/src/client.ts`: the `Client` (login, API key, refresh, `useWorkspace`).
- `mods/sdk/src/resources/portfolios.ts`: the `client.portfolios.*` methods.
- `mods/sdk/src/index.ts`: public exports.

## Spec

```
Tu código (white) -Llama→ @qcobro/sdk (ink) -HTTPS→ API de QCobro (teal)
@qcobro/sdk -Credenciales (gray)→ Autenticación (white): Login, API keys y tokens

Steps in @qcobro/sdk: 1 Autentica con login o API key · 2 Acota cada llamada al espacio
```

## Re-export

Open `designs/docs.pen` in Nib, run `get_screenshot(id: "H9oQOa", scale: 2)` and save the PNG as
`docs-site/images/sdk-overview/architecture.png`.
