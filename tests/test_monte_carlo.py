import unittest
from fastapi.testclient import TestClient

from backend.main import app
from backend.monte_carlo import experiment
from backend.simulation import portfolio, example, simulate


class MonteCarloTests(unittest.TestCase):
    def test_default(self):
        with TestClient(app) as client:
            result = client.post("/monte-carlo", json={}).json()
            self.assertEqual(result["summary"]["widespread_count"], 77)
            self.assertEqual(result["summary"]["max_failed"], 16)
            self.assertEqual(len(result["trials"]), 1000)
            self.assertEqual(result["summary"]["p95_losses"],
                             sorted(t["gross_losses"] for t in result["trials"])[949])

    def test_reproducible(self):
        def run(seed):
            return experiment(portfolio(), 100, seed, 180, 20, 50)
        self.assertEqual(run(10), run(10))
        self.assertNotEqual(run(10)["trials"], run(11)["trials"])

    def test_threshold_and_replay(self):
        graph = portfolio(size=37)
        result = experiment(graph, 60, 84, 230, 44, 50)
        self.assertEqual(result["summary"]["threshold_banks"], 19)
        for row in result["trials"]:
            frames = simulate(graph, row["bank_id"], row["shock_amount"],
                              price_drop=row["price_drop"])
            self.assertEqual(row["gross_losses"], frames[-1]["losses"])
            self.assertEqual(row["failed"], sum(len(f["new"]) for f in frames))
            self.assertEqual(row["widespread"], row["failed"] >= 19)

    def test_zero_shock(self):
        result = experiment(example(), 10, 1, 0, 100, 50)
        self.assertEqual(result["settings"]["max_drop"], 0)
        self.assertEqual(result["summary"]["max_losses"], 0)
        self.assertEqual(result["summary"]["widespread_rate"], 0)

    def test_bounds(self):
        with TestClient(app) as client:
            for bad in [{"runs": 0}, {"runs": 5001}, {"seed": -1}, {"size": 101},
                        {"threshold_pct": 0}, {"max_shock": 22}, {"max_drop": 101}]:
                self.assertEqual(client.post("/monte-carlo", json=bad).status_code, 422)
