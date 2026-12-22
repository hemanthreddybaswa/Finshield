import unittest
from unittest.mock import patch

import networkx as nx
from fastapi.testclient import TestClient

from backend.main import app
from backend.monte_carlo import experiment
from backend.sensitivity import adjusted, sweep
from backend.simulation import example, portfolio


class SensitivityTests(unittest.TestCase):
    settings = dict(runs=100, seed=17, max_shock=180, max_drop=20, threshold_pct=50)

    def test_one_factor_at_a_time(self):
        graph = example()
        self.assertEqual(adjusted(graph, "exposure", -20)["B"]["A"]["weight"], 56)
        self.assertEqual(adjusted(graph, "capital", 20).nodes["A"]["capital"], 120)
        self.assertEqual(adjusted(graph, "capital", 20)["B"]["A"]["weight"], 70)
        self.assertTrue(nx.utils.graphs_equal(graph, example()))

    def test_identical_draws_and_baseline(self):
        graph = portfolio()
        baseline = experiment(graph, **self.settings)
        for factor in ("capital", "exposure", "bonds"):
            draws = []

            def capture(*args, **kwargs):
                run = experiment(*args, **kwargs)
                draws.append([(t["bank_id"], t["shock_amount"], t["price_drop"])
                              for t in run["trials"]])
                return run

            with patch("backend.sensitivity.experiment", side_effect=capture):
                rows = sweep(graph, factor, **self.settings)["levels"]
            self.assertEqual(len(draws), 6)
            self.assertTrue(all(d == draws[0] for d in draws))
            for key, value in baseline["summary"].items():
                self.assertEqual(rows[0][key], value)
            for row in rows:
                self.assertEqual(row["more_failures"], 0)
                self.assertEqual(row["fewer_failures"] + row["unchanged"], 100)
            self.assertEqual(rows[0]["unchanged"], 100)
        self.assertTrue(nx.utils.graphs_equal(graph, portfolio()))

    def test_zero_shocks(self):
        rows = sweep(example(), "capital", **{**self.settings, "max_shock": 0})["levels"]
        self.assertTrue(all(row["mean_losses"] == 0 and row["unchanged"] == 100 for row in rows))

    def test_default_results(self):
        with TestClient(app) as client:
            rows = client.post("/sensitivity", json={}).json()["levels"]
            self.assertEqual([r["change_pct"] for r in rows], [0, 10, 20, 30, 40, 50])
            self.assertEqual([r["widespread_count"] for r in rows], [77, 42, 26, 17, 11, 0])
            self.assertEqual(rows[2]["mean_failed"], 1.592)

    def test_validation(self):
        with TestClient(app) as client:
            for bad in [{"parameter": "other"}, {"runs": 1001}, {"max_shock": 9},
                        {"threshold_pct": 101}, {"size": 3}, {"seed": True}]:
                self.assertEqual(client.post("/sensitivity", json=bad).status_code, 422)
