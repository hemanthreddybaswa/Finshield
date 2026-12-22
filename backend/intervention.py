"""Budget-limited capital support for a fixed synthetic shock."""
from math import ceil
from random import Random

from .simulation import simulate


def optimize(graph, target, shock, price_drop, budget, include_initial=False):
    eligible = [b for b in graph if include_initial or b != target]

    def evaluate(grants):
        frames = simulate(graph, target, shock, price_drop=price_drop, grants=grants)
        last = frames[-1]
        failed = [b for b, value in last["capital"].items() if value < 0]
        return dict(grants=grants, spent=sum(grants.values()), failed=len(failed),
                    failed_ids=failed, losses=last["losses"], rounds=len(frames)-1,
                    capital=last["capital"])

    baseline = current = evaluate({})
    while current["spent"] < budget:
        remaining = budget - current["spent"]
        candidates = []
        for bank in current["failed_ids"]:
            if bank not in eligible:
                continue
            # A survivor never passes on a default. Remove its excess capital
            # after a trial, leaving the same cascade with a smaller grant.
            trial = evaluate({**current["grants"], bank: remaining})
            if bank not in trial["failed_ids"]:
                amount = max(1, ceil(remaining - trial["capital"][bank]))
                trial["grants"][bank] = amount
                trial["spent"] -= remaining - amount
                trial["capital"][bank] -= remaining - amount
                candidates.append(trial)
        if not candidates:
            break
        current = min(candidates, key=lambda x: (x["failed"], x["losses"], x["spent"]))

    # Match the exact grant sizes and number of recipients in each random run.
    amounts = list(current["grants"].values())
    rng = Random(42)
    trials = [evaluate(dict(zip(rng.sample(eligible, len(amounts)), amounts)))
              for _ in range(100)]
    random_mean = {k: sum(t[k] for t in trials)/len(trials)
                   for k in ("failed", "losses", "spent")}
    saved = [b for b in baseline["failed_ids"] if b not in current["failed_ids"]]
    return dict(opening={b: graph.nodes[b]["capital"] for b in graph},
                baseline=baseline, targeted=current, random_mean=random_mean,
                trials=len(trials), seed=42, saved=saved, unused=budget-current["spent"])
