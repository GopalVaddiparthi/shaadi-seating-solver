import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Download,
  Flame,
  LayoutGrid,
  Play,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import {
  checkHealth,
  fetchDemoPreset,
  fetchStress400Preset,
  solveSeating,
} from "./api";
import { exportSeatingCsv } from "./csv";
import { GuestManager } from "./components/GuestManager";
import { HallMap } from "./components/HallMap";
import { InsightsPanel } from "./components/InsightsPanel";
import { RuleBuilder } from "./components/RuleBuilder";
import type {
  ConstraintRule,
  Guest,
  SolveRequest,
  SolveResponse,
  TableConfig,
} from "./types";

type ActiveTab = "hall" | "guests" | "rules" | "insights";

export const App: React.FC = () => {
  const [health, setHealth] = useState<string>("Checking...");
  const [healthOk, setHealthOk] = useState<boolean>(false);

  const [guests, setGuests] = useState<Guest[]>([]);
  const [tables, setTables] = useState<TableConfig[]>([]);
  const [rules, setRules] = useState<ConstraintRule[]>([]);
  const [seatsPerTable, setSeatsPerTable] = useState<number>(8);
  const [timeBudgetMs, setTimeBudgetMs] = useState<number>(2500);

  const [solution, setSolution] = useState<SolveResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>("hall");

  const runSolve = useCallback(
    async (
      gList: Guest[],
      tList: TableConfig[],
      rList: ConstraintRule[],
      seats: number,
      budget: number
    ) => {
      if (gList.length === 0) {
        setError("Add at least 1 guest before solving.");
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const req: SolveRequest = {
          guests: gList,
          tables: tList,
          seats_per_table: seats,
          rules: rList,
          time_budget_ms: budget,
          seed: 42,
        };
        const res = await solveSeating(req);
        setSolution(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to solve seating.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const loadDemo = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const preset = await fetchDemoPreset();
      setGuests(preset.guests);
      setTables(preset.tables);
      setRules(preset.rules);
      setSeatsPerTable(preset.seats_per_table);
      setTimeBudgetMs(preset.time_budget_ms);
      const res = await solveSeating(preset);
      setSolution(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load demo preset.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadStress400 = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const preset = await fetchStress400Preset();
      setGuests(preset.guests);
      setTables(preset.tables);
      setRules(preset.rules);
      setSeatsPerTable(preset.seats_per_table);
      setTimeBudgetMs(preset.time_budget_ms);
      const res = await solveSeating(preset);
      setSolution(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load 400-guest preset.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkHealth()
      .then((h) => {
        setHealth(`${h.service} v${h.version}`);
        setHealthOk(true);
      })
      .catch(() => {
        setHealth("Backend Offline");
        setHealthOk(false);
      });

    loadDemo();
  }, [loadDemo]);

  const handleExportCsv = () => {
    if (!solution) return;
    const csv = exportSeatingCsv(solution);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "shaadi_seating_plan.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalSeats = solution
    ? solution.assignments.reduce((sum, a) => sum + a.table.capacity, 0)
    : tables.reduce((sum, t) => sum + t.capacity, 0);

  return (
    <div className="app-shell">
      <header className="top-header">
        <div>
          <h1 className="brand-title">
            Shaadi Seating Solver
            <span className="status-pill">
              <span className={`dot ${healthOk ? "dot-ok" : "dot-err"}`} />
              {health}
            </span>
          </h1>
          <p className="brand-subtitle">
            Royal Banquet Constraint Optimizer &bull; O(1) Incremental Simulated Annealing
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-outline-light"
            disabled={loading}
            onClick={loadDemo}
          >
            <Sparkles size={15} /> Demo (32)
          </button>
          <button
            type="button"
            className="btn btn-outline-light"
            disabled={loading}
            onClick={loadStress400}
          >
            <Flame size={15} /> Stress (400)
          </button>
          <button
            type="button"
            className="btn btn-outline-light"
            disabled={!solution}
            onClick={handleExportCsv}
          >
            <Download size={15} /> Export CSV
          </button>
          <button
            type="button"
            className="btn btn-gold"
            disabled={loading}
            onClick={() => runSolve(guests, tables, rules, seatsPerTable, timeBudgetMs)}
          >
            <Play size={15} /> {loading ? "Solving..." : "Solve Seating"}
          </button>
        </div>
      </header>

      {error && <div className="alert-banner alert-error">{error}</div>}

      {solution?.status === "infeasible_hard" && (
        <div className="alert-banner alert-warn">
          Hard constraint conflict detected ({solution.metrics.hard_violations} violated).
          Review the <strong>Insights &amp; Audit</strong> tab to resolve conflicting rules.
        </div>
      )}

      <section className="metrics-grid">
        <div className="metric-card">
          <div className="metric-label">Solver Status</div>
          <div className="metric-value">
            {solution ? solution.status.toUpperCase() : "READY"}
          </div>
          <div className="metric-sub">
            Score: {solution ? solution.metrics.total_score : "—"}
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-label">Hard Violations</div>
          <div className="metric-value">
            {solution
              ? `${solution.metrics.hard_violations} / ${solution.metrics.hard_total}`
              : "—"}
          </div>
          <div className="metric-sub">Zero-tolerance constraints</div>
        </div>

        <div className="metric-card">
          <div className="metric-label">Soft Satisfaction</div>
          <div className="metric-value">
            {solution ? `${solution.metrics.soft_satisfaction_pct}%` : "—"}
          </div>
          <div className="metric-sub">
            {solution
              ? `${solution.metrics.soft_satisfied} / ${solution.metrics.soft_total} preferences`
              : "Preferences met"}
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-label">Solve Latency</div>
          <div className="metric-value">
            {solution ? `${solution.metrics.elapsed_ms} ms` : "—"}
          </div>
          <div className="metric-sub">
            {solution
              ? `${solution.metrics.iterations.toLocaleString()} iters (${solution.metrics.restarts} restarts)`
              : "Adaptive SA"}
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-label">Guests &amp; Capacity</div>
          <div className="metric-value">
            {guests.length} / {totalSeats || guests.length}
          </div>
          <div className="metric-sub">
            {solution ? `${solution.assignments.length} tables` : `${tables.length} tables`}
          </div>
        </div>
      </section>

      <nav className="tab-bar">
        <button
          type="button"
          className={`tab-btn ${activeTab === "hall" ? "active" : ""}`}
          onClick={() => setActiveTab("hall")}
        >
          <LayoutGrid size={16} /> Hall Floor Plan
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "guests" ? "active" : ""}`}
          onClick={() => setActiveTab("guests")}
        >
          <Users size={16} /> Guests ({guests.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "rules" ? "active" : ""}`}
          onClick={() => setActiveTab("rules")}
        >
          <ShieldCheck size={16} /> Rules ({rules.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "insights" ? "active" : ""}`}
          onClick={() => setActiveTab("insights")}
        >
          <Activity size={16} /> Insights &amp; Audit
        </button>
      </nav>

      {activeTab === "hall" && <HallMap solution={solution} />}
      {activeTab === "guests" && (
        <GuestManager
          guests={guests}
          onChange={(updated) => {
            setGuests(updated);
            // Clear custom tables if capacity is exceeded so backend auto-generates balanced tables
            if (updated.length > tables.reduce((s, t) => s + t.capacity, 0)) {
              setTables([]);
            }
          }}
          onError={setError}
        />
      )}
      {activeTab === "rules" && (
        <RuleBuilder
          guests={guests}
          rules={rules}
          onChange={setRules}
          onError={setError}
        />
      )}
      {activeTab === "insights" && <InsightsPanel solution={solution} />}
    </div>
  );
};
