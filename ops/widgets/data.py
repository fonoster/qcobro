"""Loads the cached snapshot and the muted alerts, and formats numbers. Standard library only."""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))  # python3 -I does not add the script dir
import validate  # noqa: E402

MUTE_SECONDS = 24 * 3600


def path(*parts):
    return os.path.join(os.environ.get("HOME") or os.path.expanduser("~"), *parts)


def _read(name):
    try:
        with open(name, "rb") as f:
            return f.read(validate.MAX_INPUT + 1)
    except OSError:
        return b""


def snapshot(now):
    """The last good one, validated again: the cache is not trusted either."""
    return validate.parse(_read(path(".cache", "qcobro-ops", "snapshot.json")), now)


def status():
    """The last fetch's result, or None when there was none."""
    parts = _read(path(".cache", "qcobro-ops", "status")).decode("utf-8", "replace").split()
    return parts[0] if len(parts) == 2 else None


def console():
    """Where the console is: `console=` in the config, else the API's own url."""
    values = {}
    for line in _read(path(".config", "qcobro-ops", "config")).decode("utf-8", "replace").splitlines():
        key, sep, value = line.partition("=")
        if sep:
            values[key] = value
    link = values.get("console") or values.get("url") or ""
    return link.rstrip("/") if link.startswith(("https://", "http://")) else ""


MUTED = (".config", "qcobro-ops", "muted")


def muted(now):
    """{(kind, key): epoch it was muted at}, only those still muted."""
    out = {}
    for line in _read(path(*MUTED)).decode("utf-8", "replace").splitlines():
        parts = line.split()
        if len(parts) == 3 and parts[2].isdigit() and int(parts[2]) + MUTE_SECONDS > now:
            out[(parts[0], parts[1])] = int(parts[2])
    return out


def mute(alert, now):
    rows = muted(now)
    rows[(alert["kind"], alert["key"])] = int(now)
    os.makedirs(os.path.dirname(path(*MUTED)), exist_ok=True)
    with open(path(*MUTED), "w") as f:  # rewritten, so expired lines go away
        f.writelines("%s %s %d\n" % (kind, key, at) for (kind, key), at in rows.items())


def open_alerts(s, now):
    hidden = muted(now)
    return [a for a in s["alerts"] if (a["kind"], a["key"]) not in hidden]


def find_alert(s, kind, key):
    return next((a for a in s["alerts"] if a["kind"] == kind and a["key"] == key), None) if s else None


def delivered_pct(o, suffix=""):
    """Of the attempts with a result; those in flight don't count against it. None when none has one."""
    settled = o["delivered" + suffix] + o["failed" + suffix]
    return o["delivered" + suffix] * 100 // settled if settled else None  # rounds down: never overstate


def n(v):
    return "{:,}".format(v)


def many(v, one):
    return "%s %s" % (n(v), one if v == 1 else one + "s")


def money(currency, amount):
    return {"DOP": "RD$", "USD": "US$"}.get(currency, currency + " ") + n(amount)


def age(secs):
    secs = max(0, int(secs))
    if secs < 90:
        return "just now"
    if secs < 5400:
        return "%dm ago" % round(secs / 60)
    if secs < 172800:
        return "%dh ago" % round(secs / 3600)
    return "%dd ago" % round(secs / 86400)
