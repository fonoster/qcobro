## Context

Fonoster (from the release with fonoster/fonoster#1462) has an app setting
`amd.hangupOnMachine`: AppBridge hangs up right after `amd.result` when the verdict is
`voicemail`, `machine` or `ivr`, and the call record's `fonoster.amd` gets `hungUp: true`.

## Decisions

- **Fonoster hangs up, not QCobro.** A Voz IA call is an Autopilot session inside Fonoster;
  QCobro has no session to end. The template setting only decides what the synced app asks for.
- **AMD is on only with the setting.** With `hangupOnMachineDetected` off the app has no `amd`,
  exactly as before; a verdict that changes nothing would only cost detection time.
- **The record says whether Fonoster hung up.** The gestión's path comes from
  `fonoster.amd.hungUp`, not from the verdict plus the template: a template edited after the
  call, or a verdict on a call that went on, keeps the existing `ENGAGED` behavior.
- **The path is written before the transcript.** If storing the transcript fails, Fonoster's
  redelivery finds a gestión that already has a path and does nothing more, instead of a stored
  transcript with no path that the sweep would decide as `ENGAGED`.
- **Defaults change only new templates.** The idle timeout and the setting are template values;
  an operator saves a template to apply either to its Fonoster app.
