import unittest
import networkx as nx
from backend.simulation import example, portfolio, simulate


class SimulationTests(unittest.TestCase):
    def test_chain(self):
        result = simulate(example(), "A", 120)
        self.assertEqual([r["new"] for r in result], [["A"], ["B"], ["C"], ["D"], []])
        self.assertEqual(result[-1]["losses"], 290)

    def test_rescue(self):
        result = simulate(example(), "A", 120, "B", 30)
        self.assertEqual(result[-1]["capital"], dict(A=-20, B=10, C=40, D=30))
        self.assertEqual(result[-1]["losses"], 190)

    def test_exact_zero(self):
        self.assertEqual(simulate(example(), "A", 100)[0]["new"], [])

    def test_shared_assets(self):
        g = nx.DiGraph()
        g.add_node("X", capital=10, bonds=100)
        g.add_node("Y", capital=50, bonds=100)
        result = simulate(g, "X", 0, price_drop=20)
        self.assertEqual(result[-1]["capital"], {"X": -10, "Y": 30})
        self.assertEqual(result[-1]["losses"], 40)

    def test_cycle(self):
        g = example()
        g.add_edge("A", "D", weight=10)
        self.assertEqual(simulate(g, "A", 120)[-1]["losses"], 300)

    def test_seed_and_replay(self):
        g = portfolio()
        self.assertEqual(len(g), 20)
        self.assertTrue(nx.utils.graphs_equal(g, portfolio()))
        simulate(g, "B01", 120, price_drop=20)
        self.assertTrue(nx.utils.graphs_equal(g, portfolio()))

    def test_simultaneous(self):
        g = example()
        g.add_edge("C", "A", weight=50)
        result = simulate(g, "A", 120)
        self.assertEqual(result[1]["new"], ["B", "C"])
        self.assertEqual(result[2]["capital"]["C"], -70)

    def test_network_sizes(self):
        for size in range(5, 101):
            graph = portfolio(size=size)
            self.assertEqual(len(graph), size)
            self.assertEqual(graph.number_of_edges(), size * 2)
            self.assertTrue(nx.is_strongly_connected(graph))

    def test_size_bounds(self):
        for size in (4, 101, 5.5):
            with self.assertRaises(ValueError):
                portfolio(size=size)

    def test_invalid_inputs(self):
        for kwargs in (dict(price_drop=110), dict(support=30), dict(price_drop=-5)):
            with self.assertRaises(ValueError):
                simulate(example(), "A", 120, **kwargs)


if __name__ == "__main__":
    unittest.main()

