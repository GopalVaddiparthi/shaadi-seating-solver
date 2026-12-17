import React, { useMemo, useState } from "react";
import { CheckCircle2, Sparkles, XCircle } from "lucide-react";
import type { SolveResponse } from "../types";

interface InsightsPanelProps {
  solution: SolveResponse | null;
}

export const InsightsPanel: React.FC<InsightsPanelProps> = ({ solution }) => {
  const [filter, setFilter] = useState<"all" | "satisfied" | "violated">("all");

  const filteredRules = useMemo(() => {
    if (!solution) return [];
    if (filter === "satisfied") {
      return solution.rule_evaluations.filter((r) => r.satisfied);
    }
    if (filter === "violated") {
      return solution.rule_evaluations.filter((r) => !r.satisfied);
    }
    return solution.rule_evaluations;
  }, [solution, filter]);

  if (!solution) {
    return (
      <div className="panel">
        <p style={{ color: "var(--ink-muted)", margin: 0 }}>
          Run the solver to view semantic insights and per-rule evaluations.
        </p>
      </div>
    );
  }

  return (
    <div className="two-col">
      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <Sparkles size={18} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
            Semantic Insights
          </h2>
        </div>
        <ul className="insight-list">
          {solution.semantic_insights.map((insight, idx) => (
            <li key={idx} className="insight-item">
              {insight}
            </li>
          ))}
        </ul>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">
            Rule Evaluations ({solution.rule_evaluations.length})
          </h2>
          <div style={{ display: "flex", gap: "6px" }}>
            {(["all", "satisfied", "violated"] as const).map((f) => (
              <button
                key={f}
                type="button"
                className={`btn btn-sm ${filter === f ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setFilter(f)}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Rule</th>
                <th>Status</th>
                <th>Explanation</th>
              </tr>
            </thead>
            <tbody>
              {filteredRules.map((ev) => (
                <tr key={ev.rule_id}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{ev.rule_id}</div>
                    <div style={{ fontSize: "0.72rem", color: "var(--ink-muted)" }}>
                      {ev.is_hard ? "HARD" : "SOFT"} &bull; {ev.type}
                    </div>
                  </td>
                  <td>
                    {ev.satisfied ? (
                      <span className="badge badge-ok">
                        <CheckCircle2 size={12} /> Satisfied
                      </span>
                    ) : (
                      <span className="badge badge-err">
                        <XCircle size={12} /> Violated
                      </span>
                    )}
                  </td>
                  <td>{ev.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
