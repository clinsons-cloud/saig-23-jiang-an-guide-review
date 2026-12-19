"""SQLite business data. No questions, coordinates, IP or device identifiers."""
from contextlib import closing
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import sqlite3

PROJECT_ROOT = Path(__file__).resolve().parent.parent


def timestamp():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


class GuideStore:
    def __init__(self, path=None):
        self.path = Path(path or os.environ.get(
            "SAIG_DB_PATH", PROJECT_ROOT / "data" / "guide.sqlite3")).expanduser().resolve()
        self.path.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
        # Create with private permissions before the SQLite connection opens it.
        fd = os.open(self.path, os.O_CREAT | os.O_RDWR, 0o600)
        os.close(fd)
        os.chmod(self.path, 0o600)
        with closing(self.connect()) as db, db:
            db.executescript(Path(__file__).with_name("schema.sql").read_text(encoding="utf-8"))

    def connect(self):
        db = sqlite3.connect(self.path, timeout=8)
        db.row_factory = sqlite3.Row
        return db

    def save_route(self, stops, language):
        with closing(self.connect()) as db, db:
            db.execute(
                """INSERT INTO route_plans(stops_json, language, selections, last_selected_at)
                   VALUES (?, ?, 1, ?)
                   ON CONFLICT(stops_json, language) DO UPDATE SET
                   selections = selections + 1, last_selected_at = excluded.last_selected_at""",
                (json.dumps(stops, separators=(",", ":")), language, timestamp()),
            )

    def record_evidence(self, event):
        with closing(self.connect()) as db, db:
            db.execute(
                """INSERT INTO evidence_events(created_at, mode, action, fact_ids_json,
                   source_ids_json, elapsed_ms) VALUES (?, ?, ?, ?, ?, ?)""",
                (timestamp(), event["mode"], event["action"],
                 json.dumps(event["ids"]), json.dumps(event["sources"]), event["ms"]),
            )

    def summary(self):
        """Read a consistent snapshot for the loopback-only console."""
        with closing(self.connect()) as db, db:
            db.execute("BEGIN")
            schema = dict(db.execute(
                "SELECT name, sql FROM sqlite_master WHERE type='table' "
                "AND name IN ('route_plans','evidence_events') ORDER BY name"))
            plan_count = db.execute("SELECT count(*) FROM route_plans").fetchone()[0]
            counts = dict(db.execute(
                "SELECT mode, count(*) FROM evidence_events GROUP BY mode"))
            recent = [
                {"id": row["id"], "time": row["created_at"], "mode": row["mode"], "action": row["action"],
                 "ids": json.loads(row["fact_ids_json"]),
                 "sources": json.loads(row["source_ids_json"]), "ms": row["elapsed_ms"]}
                for row in db.execute("SELECT * FROM evidence_events ORDER BY id DESC LIMIT 6")
            ]
            routes = [
                {"stops": json.loads(row["stops_json"]), "lang": row["language"],
                 "count": row["selections"], "time": row["last_selected_at"]}
                for row in db.execute(
                    "SELECT * FROM route_plans ORDER BY last_selected_at DESC, stops_json LIMIT 12")
            ]
            total = db.execute("SELECT coalesce(sum(selections),0) FROM route_plans").fetchone()[0]
            return {
                "counts": counts, "recent": recent, "routes": routes, "route_total": total,
                "database": {
                    "engine": "SQLite " + sqlite3.sqlite_version,
                    "schema": schema,
                    "rows": {"route_plans": plan_count, "evidence_events": sum(counts.values())},
                },
            }
