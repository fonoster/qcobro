# qcobro-ops widget

A SwiftBar plugin for the operator's Mac: QCobro's live numbers, and a red dot when something needs
attention. It reads `GET /api/ops/metrics` every 5 minutes.

## Turn on the API

In `qcobro.json`, then restart the apiserver:

```json
"ops": { "enabled": true, "secret": "<token>" }
```

Make the token with `printf 's%s\n' "$(openssl rand -hex 16)"`. It reads figures of every workspace:
never give it to a customer, and keep it out of this repository.

## Install

[SwiftBar](https://swiftbar.app) and python3, then:

```sh
ops/widgets/install.sh
```

Run it again to update the installed copy, or with `--uninstall` to remove it.

`~/.config/qcobro-ops/config`, with `chmod 600`:

```
url=https://qcobro.example.com
token=s0123456789abcdef0123456789abcdef
```

Plain `http` works only for `localhost`. Add `console=http://localhost:5173` when the console isn't at
the API's url, as in development.

## Reading it

- **Red dot next to the pill:** an alert is open. It closes by itself once the problem ends.
- **`⚠`:** the last update failed, so the numbers are old. The menu says why.
- **`Q ✕`:** no numbers to show. The menu says why.

**Mute for 24 hours** hides one alert on this Mac. Deleting its line from `~/.config/qcobro-ops/muted`
brings it back. **Open in console** works when the console is in that record's workspace.

What opens each alert is in the `ops-metrics` spec.

## Test

```sh
python3 ops/widgets/test/widget_test.py
```

The design is `designs/widget.pen`.
