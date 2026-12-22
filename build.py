"""Package deterministic networks and the live simulation into a single file."""
import json
from pathlib import Path
from backend.simulation import example, portfolio


def export(graph):
    return dict(nodes=dict(graph.nodes(data=True)), links=list(graph.edges.data("weight")))


if __name__ == "__main__":
    root = Path(__file__).resolve().parent
    data = {4: export(example())}
    for size in range(5, 101):
        data[size] = export(portfolio(size=size))
    template = (root / "frontend" / "dashboard.html").read_text(encoding="utf-8")
    html = template.replace("/*DATA*/", json.dumps(data, separators=(",", ":")))
    (root / "FinShield.html").write_text(html, encoding="utf-8")

