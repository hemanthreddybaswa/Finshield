import unittest

from fastapi.testclient import TestClient
from backend.main import app


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.shock = {"size": 4, "bank_id": "A", "shock_amount": 120}

    def test_live_dashboard(self):
        page = self.client.get("/")
        self.assertEqual(page.status_code, 200)
        self.assertIn('id="root"', page.text)
        self.assertIn('/assets/app.js', page.text)
        self.assertEqual(self.client.get('/assets/app.js').status_code, 200)
        self.assertEqual(self.client.get("/health").json(), {"status": "ok"})
        self.assertIn("/intervention", self.client.get("/openapi.json").json()["paths"])

    def test_network(self):
        self.assertEqual(len(self.client.get("/banks").json()), 20)
        for n in [4, 20, 37, 50, 100]:
            graph = self.client.get(f"/network?size={n}").json()
            self.assertEqual(len(graph["nodes"]), n)
            self.assertEqual(len(graph["links"]), 3 if n == 4 else n*2)

    def test_cascade(self):
        response = self.client.post("/simulate", json=self.shock).json()
        self.assertEqual(response["failed_bank_ids"], list("ABCD"))
        self.assertEqual(response["gross_losses"], 290)
        self.assertEqual(response["cascade_rounds"], 4)
        self.assertEqual(response["rounds"][-1]["new"], [])

    def test_support(self):
        result = self.client.post("/intervention", json={**self.shock, "capital_support": 30}).json()
        self.assertEqual(result["recipient"], "B")
        self.assertEqual(result["baseline"]["failed_banks"], 4)
        self.assertEqual(result["assisted"]["failed_banks"], 1)
        self.assertEqual(result["failures_prevented"], 3)

    def test_manual_recipient(self):
        result = self.client.post("/intervention", json={
            **self.shock, "capital_support": 30, "recipient": "A"}).json()
        self.assertEqual(result["assisted"]["failed_banks"], 0)

    def test_invalid_requests(self):
        for bad in [{"size": 3}, {"size": 101}, {"price_drop": 105},
                    {"bank_id": "X"}, {"shock_amount": -5}, {"size": True},
                    {"unexpected": 1}]:
            self.assertEqual(self.client.post("/simulate", json={**self.shock, **bad}).status_code, 422)
        self.assertEqual(self.client.get("/network?size=101").status_code, 422)
        self.assertEqual(self.client.post("/intervention", json={
            **self.shock, "capital_support": 30, "recipient": "X"}).status_code, 422)

    def test_no_lender(self):
        response = self.client.post("/intervention", json={
            **self.shock, "bank_id": "D", "capital_support": 0})
        self.assertEqual(response.json()["failures_prevented"], 0)
