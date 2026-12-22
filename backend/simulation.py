"""Deterministic credit and shared-asset stress tests. Amounts in whole crore."""
from random import Random
import networkx as nx


def example():
    graph = nx.DiGraph()
    for bank, capital in zip("ABCD", (100, 50, 40, 30)):
        graph.add_node(bank, capital=capital, bonds=0)
    graph.add_weighted_edges_from([("B", "A", 70), ("C", "B", 60), ("D", "C", 40)])
    return graph


def portfolio(seed=42, size=20):
    if not isinstance(size, int) or not 5 <= size <= 100:
        raise ValueError("Synthetic networks require 5 to 100 banks")
    rng = Random(seed)
    graph = nx.DiGraph()
    banks = [f"B{i:02d}" for i in range(1, size + 1)]
    for bank in banks:
        graph.add_node(bank, capital=rng.randrange(4, 14)*10,
                       bonds=rng.randrange(0, 7)*50)
    for i, lender in enumerate(banks):
        # A ring ensures each institution has a lender and a borrower.
        for offset in (1, rng.randrange(2, len(banks))):
            borrower = banks[(i+offset) % len(banks)]
            graph.add_edge(lender, borrower, weight=rng.randrange(2, 10)*10)
    return graph


def simulate(graph, target, shock, recipient=None, support=0, price_drop=0, *, grants=None):
    """Apply one shock and one price drop, then settle simultaneous defaults."""
    if target not in graph or (recipient is not None and recipient not in graph):
        raise ValueError("Unknown bank")
    if support and recipient is None:
        raise ValueError("Choose a support recipient")
    if min(shock, support, price_drop) < 0 or price_drop > 100:
        raise ValueError("Invalid shock, support or percentage")

    capital = nx.get_node_attributes(graph, "capital")
    for bank, amount in (grants or {}).items():
        if bank not in capital or amount < 0:
            raise ValueError("Invalid capital grant")
        capital[bank] += amount
    if recipient is not None:
        capital[recipient] += support
    capital[target] -= shock
    losses = shock
    for bank in graph:
        loss = graph.nodes[bank].get("bonds", 0) * price_drop / 100
        capital[bank] -= loss
        losses += loss

    rounds = []
    settled = set()
    while True:
        new = [b for b in graph if capital[b] < 0 and b not in settled]
        rounds.append(dict(capital=capital.copy(), new=new, losses=losses))
        if not new:
            break
        # Charge each default once, including claims held by failed lenders.
        settled.update(new)
        for borrower in new:
            for lender, edge in graph.pred[borrower].items():
                capital[lender] -= edge["weight"]
                losses += edge["weight"]
    return rounds
