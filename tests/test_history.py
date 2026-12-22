import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.main import app


class HistoryTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.db = Path(tmp.name) / "archive" / "runs.sqlite3"
        env = patch.dict(os.environ, FINSHIELD_DB=str(self.db))
        env.start()
        self.addCleanup(env.stop)
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def save(self, kind, settings, name="Test"):
        response = self.client.post("/history", json=dict(kind=kind, settings=settings, name=name))
        self.assertEqual(response.status_code, 201)
        return response.json()["id"]

    def test_persist_and_delete(self):
        self.assertEqual(self.client.get("/history").json(), [])
        settings = dict(size=4, bank_id="A", shock_amount=120, capital_support=30)
        first = self.save("Simulator", settings, "₹30 Cr – B's rescue")
        second = self.save("Simulator", dict(settings, capital_support=0))
        self.assertTrue(self.db.exists())
        with TestClient(app) as fresh:
            items = fresh.get("/history").json()
            self.assertEqual([r["id"] for r in items], [second, first])
            self.assertNotIn("result", items[0])
            self.assertEqual(items[0]["summary"]["failed_banks"], 4)
            self.assertEqual(items[1]["summary"]["failed_banks"], 1)
            record = fresh.get(f"/history/{first}").json()
            self.assertEqual(record["name"], "₹30 Cr – B's rescue")
            self.assertEqual(record["result"]["assisted"]["rounds"][-1]["capital"]["B"], 10)
            self.assertEqual(fresh.delete(f"/history/{first}").status_code, 204)
            self.assertEqual(fresh.get(f"/history/{first}").status_code, 404)
            self.assertEqual(fresh.delete(f"/history/{first}").status_code, 404)
            self.assertEqual(len(fresh.get("/history").json()), 1)

    def test_all_reports(self):
        for kind, settings, field in [
            ("Risk ranking", {"size": 4}, "ranking"),
            ("Interventions", dict(size=4, bank_id="A", shock_amount=120, budget=30), "targeted"),
            ("Monte Carlo", dict(runs=100, seed=7), "trials"),
            ("Sensitivity", dict(runs=100, parameter="bonds"), "levels"),
        ]:
            item = self.save(kind, settings)
            record = self.client.get(f"/history/{item}").json()
            self.assertIn(field, record["result"])
            self.assertTrue(record["summary"])
            self.assertTrue(settings.items() <= record["settings"].items())

    def test_invalid_saves_do_not_create_records(self):
        payload = dict(kind="Risk ranking", name="Test", settings={"size": 4})
        for patch_data in [{"name": " "}, {"kind": "Other"}, {"settings": {"size": -2}},
                           {"kind": "Simulator"}, {"result": "unverified"}]:
            self.assertEqual(self.client.post("/history", json={**payload, **patch_data}).status_code, 422)
        self.assertEqual(self.client.get("/history").json(), [])
