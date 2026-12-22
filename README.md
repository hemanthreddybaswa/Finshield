# FinShield

Explore how a bank failure spreads through a network of 4 to 100 synthetic banks. Replay each loss, inspect loan exposures, and compare the same shock with and without capital support.

![FinShield simulator with its default 20-bank network](docs/simulator.png)

## Step 1 · Run FinShield locally

Start with the folder containing `README.md` and `requirements.txt`. If you downloaded a ZIP, extract it first.

### Windows

1. Double-click `start.bat`.
2. Leave the terminal open and wait for the server to start.
3. Open the local URL printed in the terminal.

 FinShield tries port 8000 first, then 8001–8010, then a free port assigned by Windows. Use the printed port for the dashboard and /docs. Press Ctrl+C in the terminal to stop it. No GitHub, Vercel, Render or Node.js account is required.

The Windows package includes local dependencies for standard 64-bit CPython 3.13 on x64 Windows. Keep `vendor/packages-win64-py313.zip` compressed. The launcher automatically extracts this cache into `.runtime/` on first use. Other supported Python versions (3.10+) use a virtual environment and need internet on the first run. The optional API documentation at `/docs` may load external resources.

**Classic offline demo** — Open [FinShield.html](FinShield.html) directly for a simpler simulator without the full analysis tools or database.

### macOS and Linux

Run these commands from the project root.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

The live dashboard fetches the network and comparison results from FastAPI on the same origin. NetworkX and Python calculate each round. History uses SQLite, which Python includes. No separate database server or API key is required.

## Step 2 · Run your first experiment

1. Switch from the default 20 banks to the four-bank network. Select Bank A and the ₹120 crore initial loss.
2. Set support to 0 Cr and select Replay. A, B, C and D fail in successive rounds.
3. Set support to 30 Cr. Bank B retains ₹10 crore and only A fails.
4. Switch to 20 banks. Try B02 with a ₹120 crore shock, no support and a 0% bond price drop. Seven banks fail. Change the bond price drop to see how shared holdings affect the same network.

## Step 3 · React dashboard

Open **Simulator** in the React dashboard. On small screens select **Edit** to adjust the scenario. Metrics reflect final results. The network, bank details and table follow the selected replay round. Select a recipient to test an alternative intervention. **Export JSON** saves inputs, loans and both runs.

### Network sizes and controls

Choose 4, 20, 50 or 100 banks, or choose Custom size for any integer from 4 through 100. The four-bank network always uses the worked example. Other sizes use independent seeded networks, so changes in results may reflect different loans and capital as well as size.

The initial support is zero. Click any bank to inspect its loans without changing the shock target. Above 20 banks, the graph starts with the selected bank’s links. Choose All loans or Losses only to explore other links. Red links indicate loans already written off. The stress test is a single scenario, not a Monte Carlo experiment.

## Step 4 · Interactive bank network

The React dashboard includes Cytoscape.js in its local bundle. The standalone HTML demo retains the original SVG view.

- Drag a bank to rearrange it. Pan on the background and zoom with the wheel, pinch gesture or + and − buttons. **Fit** frames the current positions. **Reset layout** restores the original arrangement.
- Selecting a bank shows its capital and loans. Use the **Inspect bank** list to select a bank by ID. This leaves the financial shock unchanged.
- Arrows point from the borrower to the lender. Thicker lines indicate larger loans. Red arrows show losses already booked. Select a connection to inspect the amount and repayment status, or enable **Loan amounts** for labels.
- Choose **All loans**, **Losses only** or **Selected bank** to adjust which connections appear. Replay preserves the current layout. Changing the scenario starts a new layout.
- In the four-bank example, select the link between B and C. In round 1 the loan is outstanding. In round 2 B fails. In round 3 C records the ₹60 crore loss.

### Read the network and losses by round

In **Simulator**, red arrows show loan write-offs, while muted arrows show other loans. The white ring marks the initial shock. Select a bank to see its status and remaining capital. **Bank details** breaks its capital down into opening capital, support, losses and remaining capital. Select a loan to inspect the borrower and lender.

Switch to **Losses by round**. Each bar shows only new losses for that round. The top summary shows final totals, while the replay controls, bank statuses and capital table follow the selected round. Select a bar and return to **Network** to inspect that moment. Settlement includes any last write-offs after the last new default. In the default example, round 2 records ₹240 crore from B02.

![Losses by round](docs/round-losses.png)

## Step 5 · Systemic risk ranking

Select **Risk ranking** in the live dashboard. Choose a network size, select any bank, and use **Simulate default** to replay its exact scenario. **Export CSV** downloads all ranks, loan losses, direct exposures and affected banks for the selected network. The standalone offline demo does not include this analysis.

![Risk ranking for 20 synthetic banks](docs/risk-ranking.png)

Each run starts from the same opening balances. One bank receives a loss equal to its capital plus ₹5 crore, forcing a default. No capital support or bond price drop is applied. Banks are ordered by the number of **other** banks that fail, then by total loan write-offs. Identical outcomes share a rank. Direct exposure is the sum of loans owed by the initial bank. Loan losses include write-offs throughout the cascade, excluding the initial shock. The ranking measures impact conditional on failure, not the probability of failure.

In the 20-bank example, B02 owes ₹240 crore to three lenders. Its default leads to six additional failures and ₹910 crore in total write-offs. The simulator shows ₹995 crore in gross losses because it includes B02’s ₹85 crore initial shock.

## Step 6 · Intervention optimization

Set a shock in **Simulator**, then open **Interventions** in the live dashboard. The optimizer uses the same network, loss and bond price drop. It replaces manual assistance with a new plan. Enter a whole-crore budget and decide whether the initially shocked bank can receive aid. **Export plan** saves the inputs, outcomes and grants as JSON.

![Capital support comparison](docs/interventions.png)

The optimizer tries a grant for each eligible failed bank. When a grant keeps that bank solvent, it removes excess funding down to the smallest whole-crore grant that preserves the result. It chooses the trial with the fewest failures, breaking ties by gross losses and then spending. It repeats until no affordable single grant improves the outcome. All selected grants are applied together before the shock. This greedy method can miss better combinations.

Random support uses the exact same grant amounts, assigned without replacement to eligible banks in 100 draws with seed 42. The shock stays fixed. Fractional failures represent a mean. The budget is a ceiling, and the model allows zero capital to count as distressed but surviving.

For the default B02 shock, ₹40 crore to B08 and ₹30 crore to B01 reduce failures from seven to one. Both recipients finish at zero capital. With a ₹100 crore ceiling, ₹30 crore remains unused.

## Step 7 · Monte Carlo simulation

Select **Monte Carlo** on the live dashboard. The first visit uses the simulator’s network size. Adjust the bank count, number of trials, random seed, shock limits and widespread failure threshold. Settings update automatically. Choose **Open** beside a trial to reproduce it in Simulator, or **Export trials CSV** to save all inputs and outcomes. The classic offline demo does not include this module.

![Monte Carlo experiment results](docs/monte-carlo.png)

Each trial starts from the same synthetic network with no support. The program independently draws a bank, an initial loss (₹5 crore increments) and a bond price drop (1 percentage point increments) uniformly from their allowed values, including zero and the configured maxima. The four-bank example has no bonds. The seed controls the shock draws. Capital, loans and asset holdings stay fixed within an experiment.

Widespread failure means at least the selected fraction of banks fail, rounding up to a whole bank. The loss percentile uses the nearest-rank method. These are frequencies under synthetic assumptions, not real-world forecasts.

**Reproduce the example** using 20 banks, 1,000 trials, seed 42, maximum loss ₹180 crore, maximum bond drop 20% and threshold 50%. In 77 trials at least 10 banks failed. Trial 197 applies ₹170 crore to B18 with a 19% bond drop, producing 16 failures and ₹2,488 crore in gross losses.

## Step 8 · Sensitivity analysis

Open **Sensitivity** on the live dashboard. Choose one adjustment to apply across all banks before each shock. Increase opening capital, reduce interbank loan amounts, or reduce shared bond holdings. The four-bank example has no bonds. The classic offline demo does not include this analysis.

![Sensitivity analysis dashboard](docs/sensitivity.png)

Each experiment uses the original network and five changes from 10% to 50%. For each level, the same seed reproduces identical initial banks, shock amounts and bond price drops. There is no rescue aid. The model excludes funding costs and reinvestment. Switching the chart metric shows average failures, mean losses, widespread failure frequency or 95th percentile loss. Select a bar to see how many trials had fewer, equal or more failures than their baseline counterparts. **Export comparison CSV** saves all six levels with the settings.

For 20 banks and 1,000 trials per level with seed 42, maximum initial loss ₹180 crore and maximum bond drop 20%, a 20% increase in opening capital lowered the number of trials with at least ten failures from 77 to 26. In 329 paired trials fewer banks failed, while 671 had unchanged counts.

## Step 9 · SQLite experiment history

Use **Save run** on Simulator, Risk ranking, Interventions, Monte Carlo or Sensitivity. Enter a name and choose **Save experiment**. Saving is manual. The server validates the settings, repeats the calculation and archives the settings, results, timestamp and application version. It does not store graph positions or the current replay frame.

![Two saved simulations compared in History](docs/history.png)

Open **History** to search by name or filter by experiment type. Select a run to see key results and settings. Select a second run of the same type to compare them. Blue rows highlight differences. **Download JSON** retrieves the original snapshot, including full simulation rounds or trial data where applicable. **Reopen** runs the saved inputs with the current code. Results can change if the model changes. Deleting a run requires confirmation and cannot be undone.

### Local storage and backups

Python includes SQLite. The live app creates `data/finshield.sqlite3` on the first history request. Stop the server before copying that file for backup. To keep history when moving to a new project folder, copy the database to the same relative location before starting the new version. Alternatively set the `FINSHIELD_DB` environment variable to an absolute database file path before starting the server.

The classic offline HTML demo has no database. The ZIP excludes databases and the Git ignore rules exclude the data directory. If uploading through a browser, omit the data directory and virtual environment. History is shared by everyone who can access this server. Keep private experiments local.

## Assumptions and scope

The synthetic network uses seed 42. A single bond price drop is applied at the start. By default, manual support goes to the largest direct lender before defaults propagate. This illustrative rule has no optimality guarantee. Banks fail below zero capital. The dashboard labels surviving banks at or below 25% of starting capital as distressed. Each defaulted loan is written off once at zero recovery. Gross losses include write-offs at already failed banks and are not a net economic loss measure.

Liquidity stress is future work. This synthetic model is for education only.

## Deploy a demo on Render

Create a Python web service connected to this repository. Keep the root directory blank. FastAPI serves the included React build from `frontend/dist`.

- Build command — `pip install -r requirements.txt`
- Start command — `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`
- Health check path — `/health`

Open the service URL and confirm that the dashboard loads. Use only synthetic data. Anyone with access can see and delete shared runs. Free instances lose local SQLite history on restart, spin-down or redeploy. For persistent history on a paid instance, mount a disk at `/var/data` and set `FINSHIELD_DB` to `/var/data/finshield.sqlite3`. Add access controls before storing private data.

## Repository layout

- `backend/` contains the FastAPI app, simulation model, `risk_ranking.py`, `intervention.py`, `monte_carlo.py`, `sensitivity.py` and `history.py`.
- `frontend/` contains React source in `src/`, ready-to-run browser files in `dist/`, and the classic offline template in `dashboard.html`.
- `tests/` contains simulation, ranking, grant allocation, Monte Carlo and HTTP endpoint tests.
- `docs/` contains dashboard screenshots.
- `build.py` and `verify_dashboard.py` generate and verify the standalone demo.

## FastAPI endpoints

| Method | Route | Result |
| --- | --- | --- |
| GET | `/health` | Server status |
| GET | `/banks?size=20` | Bank IDs, opening capital and bond holdings |
| GET | `/network?size=20` | Nodes and loans in lender, borrower, amount order |
| GET | `/risk-ranking?size=20` | Independent default scenarios sorted by systemic impact |
| POST | `/history` | Save a named run with name, kind and settings |
| GET | `/history` | List summaries, newest first |
| GET | `/history/{item_id}` | Retrieve a complete snapshot |
| DELETE | `/history/{item_id}` | Remove one saved snapshot |
| POST | `/sensitivity` | Monte Carlo settings with 1–1,000 trials per level and parameter `capital`, `exposure` or `bonds`. Returns six levels and paired comparisons. |
| POST | `/monte-carlo` | Submit `{}` for defaults or set size, runs (1–5,000), seed, max_shock, max_drop and threshold_pct. Returns settings, summary and all trials. |
| POST | `/optimize` | Compare targeted and random grants with no aid. Send size, bank_id, shock_amount, budget, optional price_drop and include_initial (default false). |
| POST | `/simulate` | Unassisted losses, defaults and capital by round |
| POST | `/intervention` | Baseline and assisted runs with the number of failures prevented |

Try this request in PowerShell while the server is running.

```powershell
$body = @{ size = 4; bank_id = 'A'; shock_amount = 120; capital_support = 30 } | ConvertTo-Json
Invoke-RestMethod -Uri http://127.0.0.1:8000/intervention -Method Post -ContentType application/json -Body $body
```

The expected recipient is B and the expected number of failures prevented is 3. Monetary inputs are whole crore rupees. Optional `price_drop` ranges from 0 to 100 percent. The intervention route accepts an optional `recipient` bank ID. Omit `capital_support` and `recipient` when calling `/simulate`. Each response includes a final stable snapshot, which does not count as a default round.

## Rebuild and test

### React dashboard

The prebuilt dashboard works without Node.js. The packaged assets were compiled from locally installed React and Tailwind packages. For source development, use Node.js 22.12+ with the FastAPI server running. From the project root, run the following commands.

```sh
cd frontend
npm install
npm run dev
```

Open the development URL printed by Vite. Use `npm run build` in the same folder to refresh `frontend/dist/` before sharing changes. The Vite rebuild path has not been tested in this release. The Python build script below only regenerates the classic offline demo.

### Python tests and classic offline demo

Use Python 3.10 or later. From this directory in PowerShell, run

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m unittest -v
.\.venv\Scripts\python.exe build.py
```

- `backend/simulation.py` constructs directed NetworkX graphs and calculates synchronous default rounds. Loan records point from lender to borrower. The dashboard shows loss propagation in the reverse direction.
- `tests/test_simulation.py` checks the worked example, simultaneous defaults, cycles, shared assets, reproducibility and input validation.
- `build.py` embeds 97 network datasets in the HTML template. JavaScript computes the rounds locally when controls change. Edit `frontend/dashboard.html` to change the interface, then rebuild. Presets use whole crore amounts and integral bond losses.

Run `.\.venv\Scripts\python.exe verify_dashboard.py` after rebuilding to compare the offline JavaScript with the Python model. This optional check requires Node.js 18 or newer.
