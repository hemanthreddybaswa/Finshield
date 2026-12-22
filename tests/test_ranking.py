import unittest

import networkx as nx
from fastapi.testclient import TestClient

from backend.main import app
from backend.risk_ranking import rank_banks
from backend.simulation import example, portfolio


class RankingTests(unittest.TestCase):
    def test_chain(self):
        rows = rank_banks(example())
        self.assertEqual([r["bank_id"] for r in rows], list("ABCD"))
        self.assertEqual([r["additional_failures"] for r in rows], [3, 2, 1, 0])
        self.assertEqual([r["loan_losses"] for r in rows], [170, 100, 40, 0])
        self.assertEqual(rows[0]["affected_bank_ids"], list("BCD"))
        self.assertEqual(rows[0]["direct_exposure"], 70)

    def test_equal_impact_shares_rank(self):
        graph = nx.DiGraph()
        graph.add_nodes_from("DCBA", capital=100, bonds=0)
        graph.add_weighted_edges_from([("D", "A", 30), ("C", "B", 30)])
        rows = rank_banks(graph)
        self.assertEqual([r["rank"] for r in rows], [1, 1, 3, 3])
        self.assertEqual([r["bank_id"] for r in rows], list("ABCD"))

    def test_no_mutation(self):
        graph = portfolio(size=100)
        rows = rank_banks(graph)
        self.assertTrue(nx.utils.graphs_equal(graph, portfolio(size=100)))
        self.assertEqual(len({r["bank_id"] for r in rows}), 100)
        self.assertTrue(all(r["loan_losses"] >= r["direct_exposure"] for r in rows))

    def test_api_replay(self):
        with TestClient(app) as client:
            for size in (4, 20, 37, 50, 100):
                rows = client.get(f"/risk-ranking?size={size}").json()["ranking"]
                self.assertEqual(len(rows), size)
                first = rows[0]
                result = client.post("/simulate", json={
                    "size": size, "bank_id": first["bank_id"],
                    "shock_amount": first["shock_amount"]}).json()
                self.assertEqual(result["failed_banks"], first["additional_failures"] + 1)
                self.assertEqual(result["gross_losses"], first["loan_losses"] + first["shock_amount"])
            for size in (3, 101):
                self.assertEqual(client.get(f"/risk-ranking?size={size}").status_code, 422)
