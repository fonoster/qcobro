"""Widget tests: python3 ops/widgets/test/widget_test.py. The ops API is a local fake and HOME is a
temp folder, so nothing touches the network or your own config. Sample numbers are illustrative."""
import base64
import copy
import http.server
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLUGIN = os.path.join(ROOT, "qcobro-ops.5m.sh")
TOKEN = "s0123456789abcdef0123456789abcdef"


def stamp(hours_ago=0.0):
    return time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(time.time() - hours_ago * 3600))


def sample(**over):
    s = {
        "schema": 1, "ts": stamp(), "alerts": [], "calls_status": "ok",
        "gestiones": {"h24": 1240, "delivered_24h": 780, "failed_24h": 420, "engaged_24h": 312, "promises_24h": 48,
                      "channels_24h": [{"channel": "VOICE_AI", "total": 320, "delivered": 102, "failed": 198},
                                       {"channel": "SMS", "total": 920, "delivered": 678, "failed": 222}],
                      "daily": [610, 720, 690, 200, 90, 840, 910, 880, 930, 790, 260, 110, 1010, 1240]},
        "recovered": {"currencies": [{"currency": "DOP", "d7": 1284500, "today": 96200}], "payments_7d": 214,
                      "with_gestion_7d": 135, "promises_due_today": 31},
        "campaigns": {"active": 9, "paused": 2, "auto_paused": 0, "accounts": 18420, "portfolios": 14,
                      "synced_24h": 13},
        "customers": {"workspaces": 9, "active_7d": 6, "billing": True, "paying": 4, "past_due": 0,
                      "used_7d_micro": 212900000, "currency": "USD"},
    }
    s.update(over)
    return s


def an_alert(kind, key="k", name="", count=0, total=0, since=None):
    return {"kind": kind, "key": key, "name": name, "count": count, "total": total, "since": since}


class Api(http.server.BaseHTTPRequestHandler):
    status, body, seen = 200, b"", []

    def do_GET(self):
        Api.seen.append((self.path, self.headers.get("Authorization")))
        self.send_response(Api.status)
        self.end_headers()
        self.wfile.write(Api.body)

    def log_message(self, *args):
        pass


class WidgetTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Api)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = tmp.name
        os.makedirs(self.home + "/.config/qcobro-ops")
        self.config("url=http://127.0.0.1:%d\ntoken=%s\n" % (self.server.server_port, TOKEN))
        Api.seen = []
        self.serve(sample())

    def config(self, text):
        with open(self.home + "/.config/qcobro-ops/config", "w") as f:
            f.write(text)

    def serve(self, body, status=200):
        Api.status, Api.body = status, body if isinstance(body, bytes) else json.dumps(body).encode()

    def run_plugin(self, *args, **env):
        done = subprocess.run([PLUGIN, *args], capture_output=True, text=True, timeout=30,
                              env={"HOME": self.home, "PATH": os.environ["PATH"], "TZ": "UTC", **env})
        self.assertEqual(done.returncode, 0, done.stderr)
        return done.stdout

    def test_shows_the_numbers(self):
        out = self.run_plugin()
        self.assertTrue(out.startswith("| templateImage="))
        for text in ("1,240 contacts", "65% delivered · 312 engaged · 48 promises", "34% delivered",
                     "RD$1,284,500 in 7 days   +RD$96,200 today", "214 payments · 63% after a contact",
                     "31 promises due today", "9 active · 2 paused", "18,420 accounts in 14 portfolios",
                     "13 of 14 synced", "6 workspaces active this week · 9 total",
                     "4 paying · 0 past due · US$212 used in 7 days"):
            self.assertIn(text, out)
        self.assertNotIn("ALERTS", out)
        self.assertNotIn("auto-paused", out)
        self.assertEqual(Api.seen, [("/api/ops/metrics", "Bearer " + TOKEN)])

    def test_names_every_kind_of_alert_and_draws_the_dot(self):
        rows = {
            "Engine stopped · last tick 2h ago": an_alert("engine_stopped", "engine", since=stamp(2)),
            "Calls paused by Fonoster": an_alert("calls_paused", "fonoster"),
            "Auto-paused · Mora 8-30": an_alert("auto_paused", "c1", "Mora 8-30", since=stamp(1)),
            "SMS errors · 7 in the last hour": an_alert("provider_errors", "SMS", count=7),
            "Voice AI failing · 38 of 41 in the last hour": an_alert("channel_failing", "VOICE_AI", count=38, total=41),
            "No results · 3 calls": an_alert("no_results", "voice", count=3, since=stamp(2)),
            "Sync late · Consumo": an_alert("sync_late", "p1", "Consumo"),
            "Payment failed · WO1": an_alert("payment_failed", "WO1", since=stamp(5)),
        }
        self.serve(sample(alerts=list(rows.values())))
        out = self.run_plugin()
        self.assertTrue(out.startswith("| image="))
        light, dark = out.splitlines()[0].split("image=")[1].split(",")
        self.assertNotEqual(light, dark)  # SwiftBar picks one by the menu bar
        self.assertIn("ALERTS · 8 OPEN", out)
        for row in rows:
            self.assertIn(row, out)

    def test_mute_hides_one_alert_for_24_hours(self):
        self.serve(sample(alerts=[an_alert("sync_late", "p1", "Uno"), an_alert("sync_late", "p2", "Dos")]))
        self.run_plugin()
        self.run_plugin("mute", "sync_late", "p1")
        self.run_plugin("mute", "sync_late", "nope")
        out = self.run_plugin()
        self.assertIn("ALERTS · 1 OPEN", out)
        self.assertNotIn("Uno", out)
        with open(self.home + "/.config/qcobro-ops/muted", "w") as f:
            f.write("sync_late p1 %d\n" % (time.time() - 25 * 3600))
        self.assertIn("ALERTS · 2 OPEN", self.run_plugin())

    def test_links_to_the_console(self):
        self.serve(sample(alerts=[an_alert("auto_paused", "c1", "X")]))
        self.config("url=http://127.0.0.1:%d\ntoken=%s\nconsole=http://localhost:5173\n" % (
            self.server.server_port, TOKEN))
        self.run_plugin()

        def link(*args):
            return subprocess.run([sys.executable, "-I", ROOT + "/menu.py", "link", *args], capture_output=True,
                                  text=True, env={"HOME": self.home}).stdout.strip()
        self.assertEqual(link("auto_paused", "c1"), "http://localhost:5173/campaigns/c1")
        self.assertEqual(link("", ""), "http://localhost:5173")

    def test_old_numbers_are_marked_when_the_server_stops_answering(self):
        self.run_plugin()
        self.serve({"error": "query_failed"}, 503)
        out = self.run_plugin()
        self.assertTrue(out.startswith("⚠ "))
        self.assertIn("These numbers are old", out)
        self.config("url=http://127.0.0.1:1\ntoken=%s\n" % TOKEN)
        self.assertIn("Could not reach the server", self.run_plugin())

    def test_says_why_there_are_no_numbers(self):
        for status, text in ((401, "refused the token"), (404, "The ops API is off")):
            self.serve(b"{}", status)
            out = self.run_plugin()
            self.assertTrue(out.startswith("Q ✕"))
            self.assertIn(text, out)
        # The token never goes in the clear to another computer.
        for config in ("", "url=http://example.com\ntoken=%s\n" % TOKEN, "url=https://example.com\ntoken=x\n"):
            self.config(config)
            self.assertIn("Setup needed", self.run_plugin())

    def test_refuses_an_answer_of_another_shape(self):
        bad = []
        for change in (lambda s: s.pop("campaigns"), lambda s: s.update(extra=1),
                       lambda s: s["gestiones"].update(h24=1.5), lambda s: s["gestiones"]["daily"].pop(),
                       lambda s: s["alerts"].append(an_alert("auto_paused", "a b")),
                       lambda s: s.update(ts="2099-01-01T00:00:00.000Z")):
            s = copy.deepcopy(sample())
            change(s)
            bad.append(s)
        for body in [*bad, b"<html>", b"[]"]:
            self.serve(body)
            self.assertIn("no usable data", self.run_plugin())

    def test_remote_names_cannot_add_menu_items(self):
        name = 'x | bash="/bin/sh"\nInjected'
        self.serve(sample(alerts=[an_alert("sync_late", "p1", name)]))
        out = self.run_plugin()
        self.assertFalse([line for line in out.splitlines() if line.startswith("Injected")])
        self.assertNotIn('bash="/bin/sh"', [part for line in out.splitlines() for part in line.split(" | ")[1:]])

    def test_images_are_pngs_in_both_appearances(self):
        self.serve(sample(alerts=[an_alert("calls_paused", "fonoster")]))
        for look in ("Dark", "Light"):
            out = self.run_plugin(OS_APPEARANCE=look)
            images = [i for w in out.split() if w.startswith(("image=", "templateImage=")) for i in w.split("=", 1)[1].split(",")]
            self.assertEqual(len(images), 4)
            for image in images:
                self.assertTrue(base64.b64decode(image).startswith(b"\x89PNG"))


if __name__ == "__main__":
    unittest.main()
