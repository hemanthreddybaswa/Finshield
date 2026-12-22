"""Independent, reproducible shocks on one network, with no capital aid."""
from math import ceil
from random import Random
from statistics import mean

from .simulation import simulate


def experiment(graph, runs, seed, max_shock, max_drop, threshold_pct):
    rng = Random(seed)
    banks = list(graph)
    threshold = ceil(len(banks) * threshold_pct / 100)
    if not any(graph.nodes[b]["bonds"] for b in banks):
        max_drop = 0
    trials = []
    for index in range(1, runs + 1):
        # Slider-compatible inputs let each trial be replayed in the dashboard.
        bank = rng.choice(banks)
        shock = 5 * rng.randint(0, max_shock // 5)
        drop = rng.randint(0, max_drop)
        frames = simulate(graph, bank, shock, price_drop=drop)
        last = frames[-1]
        failures = sum(value < 0 for value in last["capital"].values())
        trials.append(dict(trial=index, bank_id=bank, shock_amount=shock,
                           price_drop=drop, failed=failures, gross_losses=last["losses"],
                           cascade_rounds=len(frames)-1, widespread=failures >= threshold))

    failures = [t["failed"] for t in trials]
    losses = sorted(t["gross_losses"] for t in trials)
    count = sum(t["widespread"] for t in trials)
    return {
        "settings": dict(size=len(banks), runs=runs, seed=seed, max_shock=max_shock,
                         max_drop=max_drop, threshold_pct=threshold_pct),
        "summary": dict(mean_failed=mean(failures), max_failed=max(failures),
                        mean_losses=mean(losses), max_losses=losses[-1],
                        p95_losses=losses[ceil(0.95*runs)-1],
                        threshold_banks=threshold, widespread_count=count,
                        widespread_rate=count/runs),
        "trials": trials,
    }
