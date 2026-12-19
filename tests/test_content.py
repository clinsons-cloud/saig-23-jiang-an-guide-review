"""Offline checks for the bilingual catalogue and published audio files."""
import hashlib
import json
from pathlib import Path
import unittest
from urllib.parse import urlsplit

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"


def load_data(name):
    source = (FRONTEND / name).read_text(encoding="utf-8")
    return json.loads(source.split("=", 1)[1].strip().rstrip(";"))


class ContentTest(unittest.TestCase):
    def test_sources_and_tracks(self):
        data = load_data("records.js")
        tracks = load_data("tracks.js")
        refs = {s["id"]: s for s in data["sources"]}
        self.assertEqual(len(refs), 23)
        for source in refs.values():
            self.assertTrue(source["title"] and source["org"])
            self.assertTrue(urlsplit(source["url"]).hostname.endswith(".gov.cn"))
        buildings = data["buildings"]
        self.assertEqual(len({b["id"] for b in buildings}), 10)
        facts = data["street"] + [f for b in buildings for f in b["facts"]]
        self.assertEqual(len(facts), 97)
        for fact in facts:
            self.assertIn(fact["source"], refs)
            self.assertTrue(all(fact[k].strip() for k in ["zh", "en", "pin"]))
        for b in buildings:
            entry = tracks[b["id"] + "-zh"]
            self.assertGreater(entry["duration"], 0)
            self.assertTrue(all(0 <= n < len(b["facts"]) for n in entry["facts"]))
            self.assertEqual(hashlib.sha256((FRONTEND / entry["path"]).read_bytes()).hexdigest(),
                             entry["sha256"])
        for name in ["welcome", "s1", "s2", "s3", "s4"]:
            self.assertGreater((FRONTEND / "audio" / ("lead-" + name + ".mp3")).stat().st_size, 10000)

    def test_catalogue_shares_evidence(self):
        page = (FRONTEND / "出处清单.html").read_text(encoding="utf-8")
        self.assertIn('src="records.js"', page)
        self.assertIn("window.RECORDS", page)
        self.assertIn('id="themeToggle"', page)
