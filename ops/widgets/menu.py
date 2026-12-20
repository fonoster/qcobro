#!/usr/bin/env python3
"""SwiftBar output for the qcobro-ops plugin. Standard library only; run with python3 -I.

  menu.py                     the menu (title, then the dropdown after `---`)
  menu.py last-json           the last good snapshot as one JSON line
  menu.py --card              the dropdown's information lines for card.swift (Save as image)
  menu.py link [<kind> <key>] the console page of that alert, or the console
  menu.py mute <kind> <key>   hides that alert for 24 hours

Only validated data is shown, and every remote string goes through safe(). The design is
designs/widget.pen.
"""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))  # python3 -I does not add the script dir
import data as D  # noqa: E402
import icon  # noqa: E402
import validate  # noqa: E402

HERE = os.path.dirname(os.path.realpath(__file__))
PLUGIN = os.path.join(HERE, "qcobro-ops.5m.sh")
CARD_TOOL = os.path.join(HERE, "bin", "card")  # built by install.sh when swiftc is available
CONFIG = "~/.config/qcobro-ops/config"
DARK = os.environ.get("OS_APPEARANCE", "Dark") != "Light"

# Info lines carry no action, so macOS shows them as plain text that never highlights. Colors are
# 256-color ansi codes: SwiftBar makes any line with color= clickable.
INK = {"main": 231 if DARK else 235, "detail": 251 if DARK else 242, "head": 245, "title": 245,
       "accent": 79 if DARK else 29, "warn": 214 if DARK else 166, "failing": 214 if DARK else 166,
       "error": 203 if DARK else 160}
FONT = {"main": "Menlo size=12", "detail": "Menlo size=12", "accent": "Menlo size=12", "failing": "Menlo size=12",
        "head": "HelveticaNeue size=11", "warn": "HelveticaNeue size=11", "error": "HelveticaNeue size=12",
        "title": "HelveticaNeue-Bold size=11"}

CHANNELS = {"VOICE_AI": "Voice AI", "VOICE_PRERECORDED": "Recorded", "SMS": "SMS", "EMAIL": "Email",
            "WHATSAPP": "WhatsApp", "voice": "Voice"}
MESSAGES = {
    "config": "Setup needed: add url and token to " + CONFIG,
    "http_401": "The server refused the token in " + CONFIG,
    "http_404": "The ops API is off, or the url is wrong. Check " + CONFIG,
    "unreachable": "Could not reach the server",
    "query_failed": "The server could not read its numbers",
    "oversize": "The server sent more data than expected, so it was ignored",
    "no_valid_data": "The server sent no usable data. The widget may need updating",
    "python": "python3 is not installed",
}


def safe(value):
    """Printable text with no SwiftBar separators: strips '|', backslashes and control characters."""
    return "".join(ch for ch in str(value) if ch.isprintable() and ch not in "|\\")


def paint(text, role):
    return "\x1b[38;5;%dm%s\x1b[0m" % (INK[role], text)


class Menu:
    """The lines for SwiftBar, or with card=True the information lines for card.swift."""

    def __init__(self, card):
        self.card, self.lines = card, []

    def info(self, role, text, sub=False):
        text = safe(text)
        if not self.card:
            self.lines.append("%s%s | font=%s ansi=true" % ("--" if sub else "", paint(text, role), FONT[role]))
        elif not sub:
            self.lines.append("\x1d%s\t%s" % (role, text))

    def alerts_title(self, text):
        if self.card:
            self.info("error", "● " + text)
        else:
            self.lines.append("%s%s | font=%s ansi=true" % (paint("● ", "error"), paint(text, "title"), FONT["title"]))

    def brand(self):
        if self.card:  # it has its own margins
            self.lines.append("\x1dbrand\tQCobro | image=" + icon.mark_b64(DARK))
        else:
            self.lines.append("QCobro | image=%s width=20 height=36 font=HelveticaNeue-Bold size=15"
                              % icon.mark_b64(DARK, pad=16))

    def image(self, b64, width, height):
        self.lines.append("| image=%s width=%d height=%d" % (b64, width, height))

    def line(self, sub=False):
        if not (sub and self.card):
            self.lines.append("-----" if sub else "---")

    def action(self, label, *params, refresh=False, sub=False):
        """A clickable line that runs this plugin with its fixed word and validated parameters."""
        if self.card or any(c in PLUGIN for c in '"|\n\\'):
            return
        words = " ".join("param%d=%s" % (i + 1, safe(p)) for i, p in enumerate(params))
        self.lines.append('%s%s | bash="%s" %s terminal=false refresh=%s' % (
            "--" if sub else "", label, PLUGIN, words, "true" if refresh else "false"))


def alert_text(a, now):
    """(the row, what its submenu adds)."""
    ago = D.age(now - validate.ts_epoch(a["since"])) if a["since"] else None
    channel = CHANNELS.get(a["key"], a["key"])
    kind = a["kind"]
    if kind == "engine_stopped":
        return "Engine stopped · " + ("last tick " + ago if ago else "no tick yet"), "No campaign is going out"
    if kind == "calls_paused":
        return "Calls paused by Fonoster", "Its credits ran out or its trial ended"
    if kind == "auto_paused":
        return "Auto-paused · " + a["name"], "Too many provider errors in a row · " + (ago or "")
    if kind == "provider_errors":
        return "%s errors · %s in the last hour" % (channel, D.n(a["count"])), "The provider refused to send"
    if kind == "channel_failing":
        return ("%s failing · %s of %s in the last hour" % (channel, D.n(a["count"]), D.n(a["total"])),
                "Attempts that did not reach anyone")
    if kind == "no_results":
        return ("No results · " + D.many(a["count"], "call"),
                "Still waiting after 75 minutes · oldest " + (ago or ""))
    if kind == "sync_late":
        return "Sync late · " + a["name"], "Last synced " + ago if ago else "Never synced"
    return "Payment failed · " + a["key"], "Its outreach is stopped"


def link(a):
    """The console page for an alert. The console shows it only in that record's own workspace."""
    base = D.console()
    page = {"auto_paused": "/campaigns/%s", "sync_late": "/portfolios/%s"}.get(a["kind"]) if a else None
    return base + (page % a["key"] if page else "") if base else ""


DOT = "\x1b[31m●\x1b[0m "  # the system red
DOT_STYLE = " ansi=true size=7 valign=11"  # small, level with the top of the pill; SwiftBar puts text on its right


def title(s, warn, dot):
    pct = D.delivered_pct(s["gestiones"], "_24h")
    text = "%s %s" % (icon.compact(s["gestiones"]["h24"]), "-" if pct is None else "%d%%" % pct)
    # The dot is text: the pill stays a template image, which macOS recolors to match the menu bar.
    sign = ("⚠ " if warn else "") + (DOT if dot else "")
    return "%s| templateImage=%s%s" % (sign, icon.pill_b64(text), DOT_STYLE if dot else "")


def menu(now, card=False):
    m, s, status = Menu(card), D.snapshot(now), D.status()
    if s is None or status not in ("ok", "query_failed", "unreachable"):
        m.lines += ["Q ✕", "---"]
        m.info("error", MESSAGES.get(status, "Could not update") if status else "No data yet")
        m.action("Try again", "refresh", refresh=True)
        m.line()
        m.action("Quit", "quit")
        return m.lines
    alerts = D.open_alerts(s, now)
    if not card:
        m.lines += [title(s, status != "ok", bool(alerts)), "---"]
    taken = validate.ts_epoch(s["ts"])
    m.brand()
    m.info("head", "updated %s (%s)" % (time.strftime("%H:%M", time.localtime(taken)), D.age(now - taken)))
    if status != "ok":
        m.info("warn", MESSAGES[status] + ". These numbers are old")
    if s["calls_status"] == "unknown":
        m.info("warn", "Could not check Fonoster's credits")
    m.line()
    if alerts:
        m.alerts_title("ALERTS · %d OPEN" % len(alerts))
        for a in alerts:
            row, why = alert_text(a, now)
            m.info("failing", row)
            m.info("head", why, sub=True)
            m.line(sub=True)
            m.action("Open in console", "open", a["kind"], a["key"], sub=True)
            m.action("Mute for 24 hours", "mute", a["kind"], a["key"], refresh=True, sub=True)
        m.line()

    g, r, c, w = s["gestiones"], s["recovered"], s["campaigns"], s["customers"]
    m.info("title", "CONTACTS · LAST 24 HOURS")
    m.info("main", D.many(g["h24"], "contact"))
    m.image(*icon.spark_b64(g["daily"]))
    pct = D.delivered_pct(g, "_24h")
    m.info("detail", "%s · %s engaged · %s" % (
        "no results yet" if pct is None else "%d%% delivered" % pct, D.n(g["engaged_24h"]), D.many(g["promises_24h"], "promise")))
    failing = {a["key"] for a in alerts if a["kind"] in ("channel_failing", "provider_errors")}
    for ch in g["channels_24h"]:
        pct = D.delivered_pct(ch)
        m.info("failing" if ch["channel"] in failing else "detail", "%-9s %7s   %s" % (
            CHANNELS.get(ch["channel"], ch["channel"]), D.n(ch["total"]),
            "no results yet" if pct is None else "%3d%% delivered" % pct))
    m.line()

    m.info("title", "RECOVERED")
    for sum_ in r["currencies"]:
        m.info("accent", "%s in 7 days   +%s today" % (
            D.money(sum_["currency"], sum_["d7"]), D.money(sum_["currency"], sum_["today"])))
    if r["payments_7d"]:
        m.info("detail", "%s · %d%% after a contact" % (
            D.many(r["payments_7d"], "payment"), r["with_gestion_7d"] * 100 // r["payments_7d"]))
    else:
        m.info("detail", "no payments in 7 days")
    m.info("detail", "%s due today" % D.many(r["promises_due_today"], "promise"))
    m.line()

    m.info("title", "CAMPAIGNS")
    m.info("main", "%s active · %s paused%s" % (
        D.n(c["active"]), D.n(c["paused"]),
        " · %s auto-paused" % D.n(c["auto_paused"]) if c["auto_paused"] else ""))
    m.info("detail", "%s in %s" % (D.many(c["accounts"], "account"), D.many(c["portfolios"], "portfolio")))
    m.info("detail", "%s of %s synced in the last 24 hours" % (D.n(c["synced_24h"]), D.n(c["portfolios"])))
    m.line()

    m.info("title", "CUSTOMERS")
    m.info("main", "%s active this week · %s total" % (D.many(w["active_7d"], "workspace"), D.n(w["workspaces"])))
    if w["billing"]:
        m.info("detail", "%s paying · %s past due · %s used in 7 days" % (
            D.n(w["paying"]), D.n(w["past_due"]), D.money(w["currency"], w["used_7d_micro"] // 1000000)))
    m.line()

    m.action("Open console", "open")
    if os.access(CARD_TOOL, os.X_OK):
        m.action("Save as image", "image")
    m.action("Refresh now", "refresh", refresh=True)
    m.action("Copy last snapshot (JSON)", "copy")
    m.line()
    m.action("Quit", "quit")
    return m.lines


def main(args):
    now = time.time()
    if args == ["last-json"]:
        s = D.snapshot(now)
        if s is None:
            return 1
        print(json.dumps(s, separators=(",", ":")))
    elif len(args) == 3 and args[0] in ("link", "mute"):
        a = D.find_alert(D.snapshot(now), args[1], args[2])
        if args[0] == "link":
            print(link(a))
        elif a:
            D.mute(a, now)
    else:
        print("\n".join(menu(now, card=args == ["--card"])))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
