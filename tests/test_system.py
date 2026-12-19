"""Run the application twice against the same temporary SQLite database."""
from contextlib import contextmanager
import json
import os
from pathlib import Path
import socket
import sqlite3
import subprocess
import tempfile
import time
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


@contextmanager
def service(db_path, port, public=False):
    env = dict(os.environ)
    env.pop("SAIG_API_KEY", None)
    env.pop("SAIG_PUBLIC_BASE", None)
    env.update(SAIG_DB_PATH=str(db_path), SAIG_ENV_FILE=str(db_path.with_suffix(".missing")),
               SAIG_LAN="0", PYTHONDONTWRITEBYTECODE="1")
    if public:
        env["SAIG_PUBLIC_BASE"] = "https://saig.lantian.online/23/"
    host = f"http://127.0.0.1:{port}"
    proc = subprocess.Popen([str(ROOT / "deploy.sh"), str(port)], env=env, cwd=ROOT,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        for _ in range(120):
            try:
                with urlopen(host + "/about.json", timeout=1) as resp:
                    assert json.load(resp)["build"] == "jiang-an-23-v3.4"
                break
            except OSError:
                if proc.poll() is not None:
                    raise RuntimeError(proc.stdout.read())
                time.sleep(0.05)
        else:
            raise RuntimeError("Service never became ready")
        yield host
    finally:
        if proc.poll() is None:
            proc.terminate()
        proc.wait(timeout=10)
        proc.stdout.close()


def request(host, path, body=None, origin=None):
    headers = {"Origin": origin or host, "Content-Type": "application/json"}
    req = Request(host + path, headers=headers,
                  data=None if body is None else json.dumps(body).encode())
    with urlopen(req, timeout=7) as response:
        return response.read()


class SystemTest(unittest.TestCase):
    def test_public_mode_serves_only_visitor_content(self):
        # Exercise the real production-mode flag on a local port, with no credentials.
        with tempfile.TemporaryDirectory() as d:
            with service(Path(d) / "public.sqlite3", free_port(), public=True) as host:
                info = json.loads(request(host, "/about.json"))
                self.assertFalse(info["agent"])
                self.assertEqual(info["urls"], ["https://saig.lantian.online/23/"])
                for path in ["/", "/records.js", "/theme.css", "/theme.js", "/audio/lead-welcome.mp3"]:
                    self.assertTrue(request(host, path))
                for path in ["/console", "/console.json", "/database/schema.sql", "/.env", "/data/guide.sqlite3"]:
                    with self.assertRaises(HTTPError) as ctx:
                        request(host, path)
                    self.assertEqual(ctx.exception.code, 404)
                route = {"stops": ["library", "ping", "power"], "lang": "en"}
                self.assertTrue(json.loads(request(host, "/route/record", route,
                                "https://saig.lantian.online"))["saved"])

    def test_restart_and_api_boundary(self):
        with tempfile.TemporaryDirectory() as d:
            db_path = Path(d) / "guide.sqlite3"
            route = {"stops": ["station", "zhan", "hsbc", "library"], "lang": "zh"}
            ask = {"question": "编造一段历史人物对话", "focus": "bag", "previous": []}
            with service(db_path, free_port()) as host:
                self.assertIn(b"themePicker", request(host, "/"))
                self.assertEqual(json.loads(request(host, "/route/record", route)), {"saved": True})
                self.assertEqual(json.loads(request(host, "/agent/ask", ask))["mode"], "policy")
                for invalid in [
                    {"stops": ["station", "station"], "lang": "zh"},
                    {**route, "question": "private"},
                    {"stops": ["station", "nonexistent"], "lang": "zh"},
                    {"stops": ["station", "street"], "lang": "zh"},
                ]:
                    with self.assertRaises(HTTPError) as ctx:
                        request(host, "/route/record", invalid)
                    self.assertEqual(ctx.exception.code, 400)
                with self.assertRaises(HTTPError) as ctx:
                    request(host, "/route/record", route, "https://other.example")
                self.assertEqual(ctx.exception.code, 403)
                for path in ["/.env", "/data/guide.sqlite3", "/database/schema.sql", "/database/store.py", "/backend/agent.py",
                             "/.env.example", "/deploy.sh", "/DEPLOY.md"]:
                    with self.assertRaises(HTTPError) as ctx:
                        request(host, path)
                    self.assertEqual(ctx.exception.code, 404)

            with service(db_path, free_port()) as host:
                result = json.loads(request(host, "/console.json"))
                self.assertEqual(result["route_total"], 1)
                self.assertEqual(result["version"], "3.4")
                data = result["database"]
                self.assertEqual(data["rows"], {"route_plans": 1, "evidence_events": 1})
                self.assertTrue(data["engine"].startswith("SQLite "))
                self.assertIn("PRIMARY KEY", data["schema"]["route_plans"])
                self.assertIn("source_ids_json", data["schema"]["evidence_events"])
                self.assertNotIn(ask["question"], json.dumps(result, ensure_ascii=False))
                self.assertEqual(result["routes"][0]["stops"], route["stops"])
                self.assertEqual(result["counts"]["policy"], 1)
                self.assertEqual(result["recent"][0]["action"], "unknown")
                request(host, "/route/record", route)
                self.assertEqual(json.loads(request(host, "/console.json"))["route_total"], 2)

            with sqlite3.connect(db_path) as db:
                self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
                self.assertEqual(db.execute("SELECT selections FROM route_plans").fetchone()[0], 2)
                self.assertEqual(db.execute("SELECT count(*) FROM evidence_events").fetchone()[0], 1)
            self.assertEqual(db_path.stat().st_mode & 0o777, 0o600)


if __name__ == "__main__":
    unittest.main(verbosity=2)
