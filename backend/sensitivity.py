"""One-factor sensitivity sweeps with paired random scenarios."""
from .monte_carlo import experiment


def adjusted(graph, parameter, change_pct):
    """Scale amounts on a copy, keeping all loan directions and bank IDs."""
    result = graph.copy()
    factor = 100 + change_pct
    if parameter == "exposure":
        for _, _, loan in result.edges(data=True):
            loan["weight"] = loan["weight"] * factor / 100
    elif parameter in ("capital", "bonds"):
        for _, bank in result.nodes(data=True):
            bank[parameter] = bank[parameter] * factor / 100
    else:
        raise ValueError("Unknown sensitivity parameter")
    return result


def sweep(graph, parameter, **settings):
    # experiment starts a local RNG with the same seed for every level.
    # The three supported adjustments never change the set of banks or
    # remove the last bond holding, so each run uses identical random draws.
    base = experiment(graph, **settings)
    rows = []
    for magnitude in range(0, 51, 10):
        change = magnitude if parameter == "capital" else -magnitude
        run = experiment(adjusted(graph, parameter, change), **settings) if change else base
        differences = [a["failed"] - b["failed"]
                       for a, b in zip(base["trials"], run["trials"])]
        rows.append({
            "change_pct": change,
            **run["summary"],
            "fewer_failures": sum(d > 0 for d in differences),
            "more_failures": sum(d < 0 for d in differences),
            "unchanged": differences.count(0),
        })
    return {"settings": {**base["settings"], "parameter": parameter}, "levels": rows}
