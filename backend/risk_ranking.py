"""Compare the consequences of one forced default per bank."""
from .simulation import simulate


def rank_banks(graph):
    rows = []
    for bank, node in graph.nodes(data=True):
        # One dashboard slider step past the bank's loss-absorbing capital.
        shock = node["capital"] + 5
        rounds = simulate(graph, bank, shock)
        secondary = [b for frame in rounds[1:] for b in frame["new"]]
        rows.append({
            "bank_id": bank,
            "shock_amount": shock,
            "additional_failures": len(secondary),
            "affected_bank_ids": secondary,
            "loan_losses": rounds[-1]["losses"] - shock,
            "direct_exposure": graph.in_degree(bank, weight="weight"),
            "lenders": graph.in_degree(bank),
            "cascade_rounds": len(rounds) - 1,
        })

    def impact(row):
        return row["additional_failures"], row["loan_losses"]

    rows.sort(key=lambda row: (-row["additional_failures"], -row["loan_losses"], row["bank_id"]))
    for index, row in enumerate(rows):
        if index == 0 or impact(row) != impact(rows[index - 1]):
            rank = index + 1
        row["rank"] = rank
    return rows
