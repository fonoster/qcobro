# Asset build doc: mcp-overview/overview

**Artifact:** `overview.png` (this folder)
**Used on:** `mcp/overview`
**Type:** architecture
**Audience:** Customer: behavior only, no internals (see `docs-site/AGENTS.md`)
**Size:** `900 × 494`, exported at 2×
**Node id:** `knSrg` (file: `designs/docs.pen`, Diagram Kit v2, see `images/ASSETS.md`)

> Don't edit the PNG. Change this spec and the design, then re-export node `knSrg`.

## One message

`@qcobro/mcp` wraps `@qcobro/sdk` so an MCP client such as Claude Desktop can manage QCobro: the
server validates the workspace API key and delegates every call to the SDK, which reaches the same
API the console uses.

## Sources (ground truth)

- `mods/mcp/src/env.ts`: required env vars and default endpoint.
- `mods/mcp/src/config/writeClaudeConfig.ts`: the Claude Desktop config entry.
- `mods/mcp/README.md`: setup, tools and troubleshooting.

## Spec

```
Claude Desktop (white) -MCP→ @qcobro/mcp (ink) -HTTPS→ API de QCobro (teal)
@qcobro/mcp -Credenciales (gray)→ Autenticación (white): API key de workspace

Steps in @qcobro/mcp: 1 Valida las credenciales · 2 Delega en @qcobro/sdk
Same layout as sdk-overview/architecture, so the two pages read as one system.
```

## Re-export

Open `designs/docs.pen` in Nib, run `get_screenshot(id: "knSrg", scale: 2)` and save the PNG as
`docs-site/images/mcp-overview/overview.png`.
