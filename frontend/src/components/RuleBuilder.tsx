import React, { useRef, useState } from "react";
import { Plus, Trash2, Upload } from "lucide-react";
import { parseRulesCsv } from "../csv";
import type { ConstraintRule, Guest, RuleType, TableZone } from "../types";

interface RuleBuilderProps {
  guests: Guest[];
  rules: ConstraintRule[];
  onChange: (rules: ConstraintRule[]) => void;
  onError: (msg: string) => void;
}

const PAIR_RULES = new Set<RuleType>([
  "MUST_SIT_TOGETHER",
  "MUST_SEPARATE",
  "PREFER_TOGETHER",
  "PREFER_SEPARATE",
]);

export const RuleBuilder: React.FC<RuleBuilderProps> = ({
  guests,
  rules,
  onChange,
  onError,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [type, setType] = useState<RuleType>("MUST_SIT_TOGETHER");
  const [guestA, setGuestA] = useState<string>(guests[0]?.id || "");
  const [guestB, setGuestB] = useState<string>(guests[1]?.id || "");
  const [targetZone, setTargetZone] = useState<TableZone>("mandap");
  const [weight, setWeight] = useState<number>(10);
  const [reason, setReason] = useState<string>("");

  const isPair = PAIR_RULES.has(type);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestA) return;
    if (isPair && (!guestB || guestA === guestB)) {
      onError("Pair constraints require two distinct guests.");
      return;
    }

    const nextId = `R${String(rules.length + 1).padStart(2, "0")}`;
    const newRule: ConstraintRule = {
      id: nextId,
      type,
      guest_a: guestA,
      guest_b: isPair ? guestB : null,
      target_zone: isPair ? null : targetZone,
      weight: Number(weight) || 10,
      reason: reason.trim() || null,
    };
    onChange([...rules, newRule]);
    setReason("");
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseRulesCsv(text);
      onChange(parsed);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to parse rules CSV.");
    } finally {
      e.target.value = "";
    }
  };

  const guestName = (id: string | null | undefined) => {
    if (!id) return "—";
    const found = guests.find((g) => g.id === id);
    return found ? `${found.name} (${found.id})` : id;
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="panel-title">Seating Constraints &amp; Preferences ({rules.length})</h2>
        <div>
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            style={{ display: "none" }}
            onChange={handleCsvUpload}
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={14} /> Import Rules CSV
          </button>
        </div>
      </div>

      <form className="form-row" onSubmit={handleAdd}>
        <div className="field">
          <label>Rule Type</label>
          <select value={type} onChange={(e) => setType(e.target.value as RuleType)}>
            <option value="MUST_SIT_TOGETHER">Hard: Must Sit Together</option>
            <option value="MUST_SEPARATE">Hard: Must Separate</option>
            <option value="MUST_BE_IN_ZONE">Hard: Must Be In Zone</option>
            <option value="PREFER_TOGETHER">Soft: Prefer Together</option>
            <option value="PREFER_SEPARATE">Soft: Prefer Separate</option>
            <option value="PREFER_ZONE">Soft: Prefer Zone</option>
          </select>
        </div>

        <div className="field">
          <label>Guest A</label>
          <select value={guestA} onChange={(e) => setGuestA(e.target.value)}>
            {guests.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.id})
              </option>
            ))}
          </select>
        </div>

        {isPair ? (
          <div className="field">
            <label>Guest B</label>
            <select value={guestB} onChange={(e) => setGuestB(e.target.value)}>
              {guests.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.id})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="field">
            <label>Target Zone</label>
            <select
              value={targetZone}
              onChange={(e) => setTargetZone(e.target.value as TableZone)}
            >
              <option value="mandap">Mandap</option>
              <option value="buffet">Buffet</option>
              <option value="general">General</option>
              <option value="quiet">Quiet</option>
            </select>
          </div>
        )}

        <div className="field" style={{ maxWidth: "90px" }}>
          <label>Weight</label>
          <input
            type="number"
            min={1}
            max={100}
            value={weight}
            onChange={(e) => setWeight(Number(e.target.value))}
          />
        </div>

        <div className="field">
          <label>Reason (Optional)</label>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Married couple"
          />
        </div>

        <button type="submit" className="btn btn-primary">
          <Plus size={15} /> Add Rule
        </button>
      </form>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Type</th>
              <th>Guest A</th>
              <th>Target</th>
              <th>Weight</th>
              <th>Reason</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id}>
                <td>{r.id}</td>
                <td>
                  <span
                    className={`badge ${
                      r.type.startsWith("MUST_") ? "badge-bride" : "badge-groom"
                    }`}
                  >
                    {r.type}
                  </span>
                </td>
                <td>{guestName(r.guest_a)}</td>
                <td>
                  {r.guest_b ? guestName(r.guest_b) : r.target_zone?.toUpperCase()}
                </td>
                <td>{r.weight}</td>
                <td>{r.reason || "—"}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onChange(rules.filter((item) => item.id !== r.id))}
                    title="Remove rule"
                  >
                    <Trash2 size={13} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
