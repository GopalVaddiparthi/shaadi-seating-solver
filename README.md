# Shaadi Seating Solver

**Royal Indian Wedding Banquet Seating Optimizer** — powered by an adaptive **$O(1)$ incremental-delta Simulated Annealing** engine, **AWS Serverless** (Amplify, Lambda, API Gateway, Step Functions Express), and a native **Windows Desktop** app.

---

## Overview & Key Features

Planning seating for an Indian wedding means balancing hundreds of guests across family clans, elders, VIPs, rivals, and hall zones in seconds. Shaadi Seating Solver turns complex social constraints into a conflict-free 2D banquet plan:

- **400-Guest $O(1)$ Incremental Simulated Annealing**: Pre-indexes per-guest rule adjacency lists and family/side group counts so every swap or relocate move evaluates in $O(\text{degree})$ time—solving **400 guests, 50 tables, and 65 rules in under 2.5 seconds**.
- **Zero-Violation Hard Constraints**: Enforces `MUST_SIT_TOGETHER`, `MUST_SEPARATE`, and `MUST_BE_IN_ZONE` with a `10,000.0` penalty per violation, plus clear `infeasible_hard` conflict diagnostics when rules contradict.
- **2D Banquet Floor Plan**: Interactive hall map across **Mandap** (VIP & ceremony), **Buffet** (elder-friendly proximity), **General** (Sangeet hall), and **Quiet** zones.
- **CSV Import & Export**: Import guest rosters (`data/fresh_guests.csv`, `data/shaadi_400_guests.csv`) and constraint rules (`data/sample_65_rules.csv`), and export the final seating plan to CSV.
- **Semantic Insights & Rule Audit**: Human-readable summaries covering rival separations, elder buffet placement, VIP mandap placement, and family cohesion rate.

---

## AWS Serverless Architecture

```text
┌──────────────────────┐      HTTPS / REST      ┌─────────────────────────────┐
│  AWS Amplify Hosting │ ─────────────────────► │  API Gateway / Function URL │
│  (React + esbuild)   │                        └──────────────┬──────────────┘
└──────────────────────┘                                       │
                                                               ▼
┌──────────────────────┐      lambda:invoke     ┌─────────────────────────────┐
│ AWS Step Functions   │ ─────────────────────► │  AWS Lambda (Python 3.12)   │
│ (EXPRESS Workflow)   │                        │  shaadi_solver.handler      │
└──────────────────────┘                        └─────────────────────────────┘
```

- **Frontend (`amplify.yml`, `frontend/`)**: React 18 + TypeScript bundled with `esbuild` into `frontend/dist`.
- **Compute (`src/shaadi_solver/handler.py`)**: Single Python 3.12 Lambda handler supporting API Gateway v1/v2, Lambda Function URLs, and direct Step Functions JSON invocations.
- **Orchestration (`infra/statemachine/seating_workflow.asl.json`)**: Step Functions `EXPRESS` state machine (`ValidateAndSolveSeating`) that invokes the solver Lambda and branches on `$.status` (`optimal` / `feasible` vs `infeasible_hard`).
- **IaC (`infra/template.yaml`)**: Complete AWS SAM template defining `SolverFunction`, `SeatingStateMachine`, Function URL + CORS, API Gateway routes (`/health`, `/preset/demo`, `/preset/stress400`, `/solve`), and stack outputs.

---

## Quick Start

### 1. Web / Local Mode

1. **Install Python backend** (Python 3.12+):
   ```bash
   pip install -e ".[dev]"
   ```
2. **Build frontend**:
   ```bash
   cd frontend
   npm install
   npm run build
   cd ..
   ```
3. **Run local HTTP bridge**:
   ```bash
   python -m shaadi_solver.local_server --port 8000
   ```
   Open `http://127.0.0.1:8000` in your browser.
4. **Run tests**:
   ```bash
   pytest
   ```

### 2. AWS SAM / Console Deployment

- **SAM CLI**:
  ```bash
  sam build --template-file infra/template.yaml
  sam deploy --guided
  ```
- **Direct Lambda ZIP upload** (AWS Console):
  ```bash
  python scripts/build_lambda_zip.py
  ```
  Upload `dist/shaadi_solver_lambda.zip` to a Python 3.12 (`x86_64`) Lambda function with handler `shaadi_solver.handler.lambda_handler` and a 30s timeout.
- **AWS Amplify**: Connect this repository; `amplify.yml` builds `frontend/dist` automatically. Set `VITE_API_BASE_URL` to your deployed `ApiBaseUrl` or `FunctionUrl`.

### 3. Windows Desktop Installer (`v1.0.0`)

- **End users**: Download `ShaadiSeatingSolver_Setup.exe` from **GitHub Releases (`v1.0.0`)** and run the installer.
- **Build from source**:
  ```bash
  pip install -e ".[desktop]"
  cd frontend && npm install && npm run build && cd ..
  pyinstaller shaadi_solver.spec
  ```
  Then compile `scripts/installer.iss` with **Inno Setup 6** to produce `release/ShaadiSeatingSolver_Setup.exe`.
