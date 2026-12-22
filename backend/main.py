"""FinShield local API. Monetary inputs use whole crore rupees."""
from pathlib import Path
from functools import lru_cache
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from . import history

from .simulation import example, portfolio, simulate
from .risk_ranking import rank_banks
from .intervention import optimize
from .monte_carlo import experiment
from .sensitivity import sweep

app = FastAPI(title="FinShield", version="0.9.0")
ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "frontend" / "dist"
app.mount("/assets", StaticFiles(directory=DIST / "assets", check_dir=False), name="assets")
Size = Annotated[int, Query(ge=4, le=100)]
Amount = Annotated[int, Field(ge=0, le=1_000_000)]


class Shock(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    size: int = Field(default=20, ge=4, le=100)
    bank_id: str = Field(min_length=1, max_length=12)
    shock_amount: Amount
    price_drop: int = Field(default=0, ge=0, le=100)


class Intervention(Shock):
    capital_support: Amount
    recipient: str | None = Field(default=None, max_length=12)


class RescuePlan(Shock):
    budget: Amount
    include_initial: bool = False


class MonteCarlo(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    size: int = Field(default=20, ge=4, le=100)
    runs: int = Field(default=1000, ge=1, le=5000)
    seed: int = Field(default=42, ge=0, le=2147483647)
    max_shock: int = Field(default=180, ge=0, le=300, multiple_of=5)
    max_drop: int = Field(default=20, ge=0, le=100)
    threshold_pct: int = Field(default=50, ge=1, le=100)


class Sensitivity(MonteCarlo):
    runs: int = Field(default=1000, ge=1, le=1000)
    parameter: Literal["capital", "exposure", "bonds"] = "capital"


def network(size):
    return example() if size == 4 else portfolio(size=size)


@app.post("/sensitivity")
def sensitivity(req: Sensitivity):
    """Compare six parameter levels with identical shocks and no rescue aid."""
    return sweep(network(req.size), **req.model_dump(exclude={"size"}))


@app.post("/monte-carlo")
def monte_carlo(req: MonteCarlo):
    """Sample uniformly distributed shocks on a fixed, unassisted network."""
    return experiment(network(req.size), **req.model_dump(exclude={"size"}))


def describe(graph):
    return {"nodes": dict(graph.nodes(data=True)), "links": list(graph.edges.data("weight"))}


@app.get("/", response_class=HTMLResponse, include_in_schema=False)
def dashboard():
    return (DIST / "index.html").read_text(encoding="utf-8")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/banks")
def banks(size: Size = 20):
    return [{"id": bank, **info} for bank, info in network(size).nodes(data=True)]


@app.get("/network")
def network_data(size: Size = 20):
    """Each link is [lender, borrower, exposure in crore]."""
    return describe(network(size))


@lru_cache(maxsize=16)
def _ranking(size):
    # Size uniquely identifies a fixed, reproducible network in this version.
    return rank_banks(network(size))


@app.get("/risk-ranking")
def risk_ranking(size: Size = 20):
    """Rank independent defaults by additional failures, then loan losses in crore."""
    return {"size": size, "ranking": _ranking(size)}


def checked_graph(req):
    graph = network(req.size)
    if req.bank_id not in graph:
        raise HTTPException(422, "Bank does not exist in this network")
    return graph


def evaluate(graph, req, recipient=None, support=0):
    frames = simulate(graph, req.bank_id, req.shock_amount, recipient, support, req.price_drop)
    failed = [bank for bank, value in frames[-1]["capital"].items() if value < 0]
    return {
        "total_banks": len(graph),
        "failed_banks": len(failed),
        "failed_bank_ids": failed,
        "surviving_banks": len(graph) - len(failed),
        "gross_losses": frames[-1]["losses"],
        "cascade_rounds": len(frames) - 1,
        "rounds": frames,
    }


@app.post("/simulate")
def simulate_shock(req: Shock):
    """Return the unassisted cascade, ending with a stable snapshot."""
    return evaluate(checked_graph(req), req)


@app.post("/optimize")
def optimize_support(req: RescuePlan):
    """Compare a greedy rescue plan with no aid and matched random grants."""
    return optimize(checked_graph(req), req.bank_id, req.shock_amount,
                    req.price_drop, req.budget, req.include_initial)


@app.post("/intervention")
def compare(req: Intervention):
    """Compare the same shock with and without one capital injection."""
    graph = checked_graph(req)
    recipient = req.recipient
    if recipient is None:
        loans = graph.pred[req.bank_id]
        recipient = max(loans, key=lambda b: loans[b]["weight"], default=None)
    if (recipient is not None or req.capital_support) and recipient not in graph:
        raise HTTPException(422, "Choose a valid bank to receive capital support")
    baseline = evaluate(graph, req)
    assisted = evaluate(graph, req, recipient, req.capital_support) if req.capital_support else baseline
    return {
        "recipient": recipient,
        "capital_support": req.capital_support,
        "baseline": baseline,
        "assisted": assisted,
        "failures_prevented": baseline["failed_banks"] - assisted["failed_banks"],
    }


class RankingSettings(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    size: int = Field(ge=4, le=100)


class SaveExperiment(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=80)
    kind: Literal["Simulator", "Risk ranking", "Interventions", "Monte Carlo", "Sensitivity"]
    settings: dict


@app.post("/history", status_code=201)
def save_experiment(req: SaveExperiment):
    """Validate inputs and reproduce results before archiving them locally."""
    models = {"Simulator": Intervention, "Risk ranking": RankingSettings,
              "Interventions": RescuePlan, "Monte Carlo": MonteCarlo, "Sensitivity": Sensitivity}
    try:
        config = models[req.kind].model_validate(req.settings)
    except ValidationError as exc:
        raise HTTPException(422, "Invalid experiment settings") from exc
    settings = config.model_dump()
    if req.kind == "Simulator":
        result = compare(config)
        summary = {k: result["assisted"][k] for k in ("failed_banks", "gross_losses", "cascade_rounds")}
        summary["failures_prevented"] = result["failures_prevented"]
        summary["recipient"] = result["recipient"]
    elif req.kind == "Risk ranking":
        result = risk_ranking(config.size)
        summary = {k: result["ranking"][0][k] for k in ("bank_id", "additional_failures", "loan_losses")}
    elif req.kind == "Interventions":
        result = optimize_support(config)
        summary = {"failed_banks": result["targeted"]["failed"], "spent": result["targeted"]["spent"],
                   "gross_losses": result["targeted"]["losses"], "failures_prevented": len(result["saved"])}
    elif req.kind == "Monte Carlo":
        result = monte_carlo(config)
        settings = result["settings"]
        summary = result["summary"]
    else:
        result = sensitivity(config)
        settings = result["settings"]
        summary = {"base_failures": result["levels"][0]["mean_failed"],
                   **{str(r["change_pct"])+"%": r["mean_failed"] for r in result["levels"][1:]}}
    return {"id": history.save(req.name, req.kind, app.version, settings, summary, result)}


@app.get("/history")
def list_history():
    return history.recent()


@app.get("/history/{item_id}")
def get_history(item_id: int):
    item = history.read(item_id)
    if item is None:
        raise HTTPException(404, "Experiment not found")
    return item


@app.delete("/history/{item_id}", status_code=204)
def delete_history(item_id: int):
    if not history.remove(item_id):
        raise HTTPException(404, "Experiment not found")
