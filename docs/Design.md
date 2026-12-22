# FinShield AI

**Simulate the Crisis. Identify the Risk. Protect the System**

**PS6 · Interdependent Financial Network Contagion and Systemic Risk Simulation**

FinShield AI is a proposed web application for exploring how a financial shock at one bank can spread through a network of 20–50 synthetic banks. Users will be able to replay the same crisis with different rescue strategies and compare how many banks survive, how much they lose, and how much support each strategy costs.

> **Project status — Design stage.** This README describes the planned prototype. The example below is a hand calculation. The application, automated tests, and live deployment are pending.

## Example: Can ₹30 crore prevent three more failures?

Suppose Bank A loses ₹120 crore. Bank B lent money to A, Bank C lent to B, and Bank D lent to C. In this example, a bank fails when its capital falls below zero, and lenders recover nothing from a failed borrower.

```mermaid
flowchart LR
    A[Bank A] -->|₹70 Cr loss| B[Bank B]
    B -->|₹60 Cr loss| C[Bank C]
    C -->|₹40 Cr loss| D[Bank D]
```

The arrows show how **losses spread** from a defaulting borrower to its lenders. The underlying loan records run in the opposite direction, from lender to borrower.

| Bank | Starting capital | Loss without support | Capital after loss | Capital with support for B |
| --- | ---: | ---: | ---: | ---: |
| A | ₹100 Cr | ₹120 Cr | −₹20 Cr | −₹20 Cr |
| B | ₹50 Cr | ₹70 Cr | −₹20 Cr | ₹10 Cr |
| C | ₹40 Cr | ₹60 Cr | −₹20 Cr | ₹40 Cr |
| D | ₹30 Cr | ₹40 Cr | −₹10 Cr | ₹30 Cr |

Without intervention, all four banks fail. If Bank B receives ₹30 crore before absorbing the loss, it retains **₹50 Cr + ₹30 Cr − ₹70 Cr = ₹10 Cr**. It can repay Bank C, so the cascade stops after Bank A. Only one bank fails.

## Planned dashboard

1. **Explore the network.** Inspect each bank’s capital, liquidity, outstanding loans, and asset holdings.
2. **Apply a shock.** Choose a bank and a loss amount, or reduce the price of an asset held by several banks.
3. **Replay the cascade.** Step through each round and see which banks are healthy, distressed, or failed. Inspect the source of each loss.
4. **Compare interventions.** Replay the same scenario with no support, random support, or targeted support. Compare random and targeted allocations under the same budget.
5. **Review outcomes.** Compare failures, gross simulated losses, cascade depth, and support used.

## How the simulation will work

### Two ways losses spread

- **Interbank lending.** Each bank is a node in a directed graph. Each edge records a loan from a lender to a borrower, weighted by the outstanding amount. When a borrower defaults, its lenders lose the unrecovered portion of their loans.
- **Shared asset holdings.** A price decline affects every bank holding the asset, even when those banks have no direct loans between them. For example, a 20% price drop on a ₹50 crore holding produces a ₹10 crore loss.

### Round-by-round calculation

After applying the initial shock, the engine will update each bank’s capital using the losses and support recorded for that round.

```text
Closing capital = Opening capital
                − New losses on loans
                − New losses on shared assets
                + New capital support
```

The engine will calculate losses for all banks before updating their status together. Each defaulted loan will be charged once, and asset losses will reflect only the latest price change. The simulation will stop when no further losses or status changes occur.

Liquidity support will be tracked separately from capital injections. Exposure limits will be tested as a preventive measure before the shock.

### Measuring systemic risk

| Experiment | Method | What it shows |
| --- | --- | --- |
| Systemic importance | Trigger each bank’s failure separately on the same network | Which failures cause the most additional defaults and losses |
| Intervention comparison | Replay identical shocks with different support allocations | How many failures each strategy prevents for a given budget |
| Monte Carlo simulation | Run randomized scenarios with recorded seeds, for example 1,000 trials | Average and worst-case cascade size, average losses, and frequency of widespread failure |
| Sensitivity analysis | Vary one parameter at a time while replaying the same scenarios | How outcomes change as capital buffers, recovery rates, or exposures change |

The core simulation uses graph algorithms and numerical calculations. It requires no trained AI model, paid AI API, or GPU.

## Proposed technology stack

| Component | Tools |
| --- | --- |
| Web interface | React, Vite, Tailwind CSS |
| Network visualization and charts | Cytoscape.js, Recharts |
| API and input validation | Python, FastAPI, Pydantic, Uvicorn |
| Graph and numerical analysis | NetworkX, NumPy, pandas |
| Data storage | CSV and JSON for the prototype, optional PostgreSQL for saved runs |
| Development and testing | VS Code, Git, GitHub, pytest, Postman, Swagger UI |
| Deployment | Vercel for the frontend, Render for the backend, GitHub Actions for automated checks |

## Proposed repository structure

```text
FinShield-AI/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── charts/
│   │   ├── services/
│   │   └── App.jsx
│   └── package.json
├── backend/
│   ├── main.py
│   ├── graph_engine.py
│   ├── simulation.py
│   ├── intervention.py
│   ├── risk_ranking.py
│   ├── monte_carlo.py
│   ├── sensitivity.py
│   ├── data/
│   │   ├── banks.csv
│   │   ├── loans.csv
│   │   └── assets.csv
│   ├── tests/
│   └── requirements.txt
└── README.md
```

The data generator will use a fixed random seed so a scenario can be reproduced. Monetary values will be recorded in Indian rupees, in crores (₹ Cr).

## Planned API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/banks` | List banks and their financial buffers |
| GET | `/network` | Retrieve lending relationships and shared holdings |
| POST | `/simulate` | Apply a shock and return the results for each round |
| POST | `/intervention` | Compare rescue strategies under a specified budget |
| GET | `/risk-ranking` | Rank banks by the impact of their failure |
| POST | `/monte-carlo` | Run randomized scenarios |
| POST | `/sensitivity` | Evaluate a range of values for one parameter |

## Development and deployment plan

The commands below assume the proposed source files and dependency manifests have been added. They cannot run from this README alone.

### Local development

From the repository root, start the backend in a PowerShell terminal with Python installed.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

In a second PowerShell terminal, start the frontend from the repository root with Node.js and npm installed.

```powershell
cd frontend
npm install
$env:VITE_API_URL = "http://localhost:8000"
npm run dev
```

Open the local URL printed by Vite. The planned FastAPI documentation will be available at `http://localhost:8000/docs`. Configure FastAPI’s allowed origins to include the local frontend URL.

### Cloud deployment

1. Push the frontend and backend source code to GitHub.
2. Create a [Render web service](https://render.com/docs/deploy-fastapi) using `backend` as the root directory. Build with `pip install -r requirements.txt` and start with `uvicorn main:app --host 0.0.0.0 --port $PORT`.
3. Import the repository into [Vercel](https://vercel.com/docs/frameworks/frontend/vite). Select `frontend` as the root directory, use the Vite preset, and set `VITE_API_URL` to the deployed Render URL before building.
4. Add the deployed frontend origin to the [FastAPI CORS configuration](https://fastapi.tiangolo.com/tutorial/cors/) and verify that the dashboard can load the network and run a scenario.

## Prototype validation checklist

- [ ] Reproduce four failures without support and one failure with ₹30 crore of support for Bank B.
- [ ] Confirm that a defaulted loan causes a loss only once across multiple rounds.
- [ ] Verify that a shared asset price drop affects two banks with no direct lending relationship.
- [ ] Reproduce identical results with the same input data, parameters, and random seed.
- [ ] Compare random and targeted support using the same scenarios and budget.
- [ ] Verify that the dashboard totals match the round-by-round simulation records.

## Scope and limitations

FinShield AI is intended for education and experimentation with synthetic data. Its results depend on assumptions about capital, default thresholds, asset prices, and recovery rates. The model has not been validated for real-world banking decisions or regulatory use.
