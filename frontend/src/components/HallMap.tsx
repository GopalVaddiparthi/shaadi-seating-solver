import React, { useMemo, useState } from "react";
import { Crown, Users } from "lucide-react";
import type { SolveResponse, TableAssignment } from "../types";

interface HallMapProps {
  solution: SolveResponse | null;
}

export const HallMap: React.FC<HallMapProps> = ({ solution }) => {
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);

  const selectedAssignment: TableAssignment | null = useMemo(() => {
    if (!solution || solution.assignments.length === 0) return null;
    return (
      solution.assignments.find((a) => a.table.id === selectedTableId) ||
      solution.assignments[0]
    );
  }, [solution, selectedTableId]);

  if (!solution) {
    return (
      <div className="panel">
        <p style={{ color: "var(--ink-muted)", margin: 0 }}>
          Click <strong>Solve Seating</strong> to generate the 2D banquet floor plan.
        </p>
      </div>
    );
  }

  return (
    <div className="two-col">
      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">2D Banquet Hall Floor Plan</h2>
          <span style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
            Click any table to inspect seated guests
          </span>
        </div>

        <div className="hall-canvas">
          <div className="zone-backdrop zone-mandap">Mandap Zone (VIP &amp; Ceremony)</div>
          <div className="zone-backdrop zone-general">General Sangeet Hall</div>
          <div className="zone-backdrop zone-quiet">Quiet Lounge</div>
          <div className="zone-backdrop zone-buffet">Buffet Courtyard (Elder-Friendly)</div>

          {solution.assignments.map((a) => {
            const isSelected = selectedAssignment?.table.id === a.table.id;
            return (
              <button
                key={a.table.id}
                type="button"
                className={`table-node ${isSelected ? "selected" : ""}`}
                style={{ left: `${a.table.x}%`, top: `${a.table.y}%` }}
                onClick={() => setSelectedTableId(a.table.id)}
                title={`${a.table.label} (${a.occupancy}/${a.table.capacity})`}
              >
                <div className="table-node-id">{a.table.id}</div>
                <div className="table-node-occ">
                  {a.occupancy}/{a.table.capacity} seats
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="panel">
        {selectedAssignment ? (
          <>
            <div className="panel-header">
              <div>
                <h2 className="panel-title">{selectedAssignment.table.label}</h2>
                <div style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>
                  Zone: <strong>{selectedAssignment.table.zone.toUpperCase()}</strong> &bull;{" "}
                  {selectedAssignment.occupancy}/{selectedAssignment.table.capacity} seats (
                  {selectedAssignment.utilization_pct}%)
                </div>
              </div>
              <Users size={20} color="var(--maroon)" />
            </div>

            {selectedAssignment.guests.length === 0 ? (
              <p style={{ color: "var(--ink-muted)" }}>No guests assigned to this table.</p>
            ) : (
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Guest</th>
                      <th>Side</th>
                      <th>Group</th>
                      <th>Age</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedAssignment.guests.map((g) => (
                      <tr key={g.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>
                            {g.name}{" "}
                            {g.vip && (
                              <span className="badge badge-vip">
                                <Crown size={11} /> VIP
                              </span>
                            )}
                          </div>
                          {g.dietary && (
                            <div style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>
                              Diet: {g.dietary}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className={`badge badge-${g.side}`}>{g.side}</span>
                        </td>
                        <td>{g.group}</td>
                        <td>{g.age_group}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : (
          <p>Select a table to inspect guests.</p>
        )}
      </div>
    </div>
  );
};
