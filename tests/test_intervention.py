import unittest

from fastapi.testclient import TestClient

from backend.intervention import optimize
from backend.main import app
from backend.simulation import example, portfolio, simulate


class InterventionTests(unittest.TestCase):
    def test_minimum_grant(self):
        plan = optimize(example(), "A", 120, 0, 30)
        self.assertEqual(plan["targeted"]["grants"], {"B": 20})
        self.assertEqual(plan["targeted"]["capital"]["B"], 0)
        self.assertEqual(plan["saved"], ["B", "C", "D"])
        self.assertEqual(plan["unused"], 10)
        self.assertEqual(plan["random_mean"]["spent"], 20)

    def test_allow_initial_bank(self):
        plan = optimize(example(), "A", 120, 0, 20, True)
        self.assertEqual(plan["targeted"]["grants"], {"A": 20})
        self.assertEqual(plan["targeted"]["failed"], 0)

    def test_no_spending(self):
        for shock, budget in [(0, 100), (120, 0), (120, 9)]:
            plan = optimize(example(), "A", shock, 0, budget)
            self.assertEqual(plan["baseline"], plan["targeted"])
            self.assertEqual(plan["unused"], budget)

    def test_reproducibility(self):
        graph = portfolio()
        plan = optimize(graph, "B02", 120, 0, 100)
        self.assertEqual(plan, optimize(graph, "B02", 120, 0, 100))
        self.assertEqual(plan["targeted"]["grants"], {"B08": 40, "B01": 30})
        self.assertEqual(plan["random_mean"]["spent"], 70)
        self.assertEqual(len(plan["saved"]), 6)

    def test_replay_multiple_grants(self):
        for size, budget in [(20, 100), (37, 300), (50, 250), (100, 500)]:
            graph = portfolio(size=size)
            plan = optimize(graph, "B02", 120, 23, budget)
            result = plan["targeted"]
            self.assertLessEqual(result["spent"], budget)
            self.assertEqual(result["spent"], plan["random_mean"]["spent"])
            self.assertNotIn("B02", result["grants"])
            final = simulate(graph, "B02", 120, price_drop=23, grants=result["grants"])[-1]
            self.assertEqual(result["capital"], final["capital"])
            self.assertEqual(result["losses"], final["losses"])

    def test_api(self):
        args = dict(size=4, bank_id="A", shock_amount=120, budget=30)
        with TestClient(app) as client:
            result = client.post("/optimize", json=args).json()
            self.assertEqual(result["targeted"]["failed"], 1)
            for bad in [{"budget": -1}, {"budget": 1.5}, {"bank_id": "Z"},
                        {"size": 101}, {"include_initial": 1}]:
                self.assertEqual(client.post("/optimize", json={**args, **bad}).status_code, 422)
