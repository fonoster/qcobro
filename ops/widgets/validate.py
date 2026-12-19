#!/usr/bin/env python3
"""Validates what the ops API answers: one snapshot in on stdin, the same out, or exit 1.

Remote text reaches SwiftBar lines and parameters, so shapes are checked exactly. A new field on the
server needs one here too; the server's type is OpsSnapshot in
mods/apiserver/src/functions/ops/readOpsSnapshot.ts. Standard library only.
"""
import calendar
import json
import re
import sys
import time

MAX_NAT = 9007199254740991
MAX_INPUT = 2 * 1024 * 1024
FUTURE_SLACK = 300
KINDS = ("engine_stopped", "calls_paused", "auto_paused", "provider_errors", "channel_failing",
         "no_results", "sync_late", "payment_failed")
TS_RE = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z")
KEY_RE = re.compile(r"[A-Za-z0-9_-]{1,64}")
CURRENCY_RE = re.compile(r"[A-Z]{3}")


def nat(v):
    return type(v) is int and 0 <= v <= MAX_NAT  # rejects bool and float


def text(v, pattern):
    return isinstance(v, str) and pattern.fullmatch(v) is not None


def ts_epoch(ts):
    """Epoch seconds, or None when it isn't a real date in the server's format."""
    if not text(ts, TS_RE):
        return None
    try:
        return calendar.timegm(time.strptime(ts[:19], "%Y-%m-%dT%H:%M:%S"))
    except (ValueError, OverflowError):
        return None


def shape(o, **checks):
    """An object with exactly these keys, each passing its check."""
    return isinstance(o, dict) and set(o) == set(checks) and all(check(o[k]) for k, check in checks.items())


def list_of(check, most):
    return lambda v: isinstance(v, list) and len(v) <= most and all(check(x) for x in v)


def alert(o):
    return shape(o, kind=lambda v: v in KINDS, key=lambda v: text(v, KEY_RE),
                 name=lambda v: isinstance(v, str), count=nat, total=nat,
                 since=lambda v: v is None or ts_epoch(v) is not None)


def channel(o):
    return shape(o, channel=lambda v: text(v, KEY_RE), total=nat, delivered=nat, failed=nat)


def currency(o):
    return shape(o, currency=lambda v: text(v, CURRENCY_RE), d7=nat, today=nat)


def snapshot(o, now):
    return shape(
        o,
        schema=lambda v: type(v) is int and v == 1,
        ts=lambda v: ts_epoch(v) is not None and ts_epoch(v) <= now + FUTURE_SLACK,
        alerts=list_of(alert, 10000),
        calls_status=lambda v: v in ("ok", "paused", "unknown", "off"),
        gestiones=lambda v: shape(
            v, h24=nat, delivered_24h=nat, failed_24h=nat, engaged_24h=nat, promises_24h=nat,
            channels_24h=list_of(channel, 16),
            daily=lambda d: list_of(nat, 14)(d) and len(d) == 14),
        recovered=lambda v: shape(
            v, currencies=list_of(currency, 16), payments_7d=nat, with_gestion_7d=nat,
            promises_due_today=nat),
        campaigns=lambda v: shape(
            v, active=nat, paused=nat, auto_paused=nat, accounts=nat, portfolios=nat, synced_24h=nat),
        customers=lambda v: shape(
            v, workspaces=nat, active_7d=nat, billing=lambda b: type(b) is bool, paying=nat,
            past_due=nat, used_7d_micro=nat, currency=lambda c: text(c, CURRENCY_RE)),
    )


def parse(raw, now=None):
    """The snapshot in `raw`, or None when it isn't a valid one."""
    if len(raw) > MAX_INPUT:
        return None
    try:
        o = json.loads(raw)
        return o if snapshot(o, time.time() if now is None else now) else None
    except (ValueError, TypeError, RecursionError):
        return None


if __name__ == "__main__":
    good = parse(sys.stdin.buffer.read(MAX_INPUT + 1))
    if good is None:
        sys.exit(1)
    print(json.dumps(good, separators=(",", ":")))
