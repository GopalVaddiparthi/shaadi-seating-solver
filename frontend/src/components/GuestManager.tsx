import React, { useMemo, useRef, useState } from "react";
import { Plus, Trash2, Upload } from "lucide-react";
import { parseGuestsCsv } from "../csv";
import type { AgeGroup, Guest, Side } from "../types";

interface GuestManagerProps {
  guests: Guest[];
  onChange: (guests: Guest[]) => void;
  onError: (msg: string) => void;
}

export const GuestManager: React.FC<GuestManagerProps> = ({
  guests,
  onChange,
  onError,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [side, setSide] = useState<Side>("bride");
  const [group, setGroup] = useState("Sharma Family");
  const [ageGroup, setAgeGroup] = useState<AgeGroup>("adult");
  const [vip, setVip] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return guests;
    return guests.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.id.toLowerCase().includes(q) ||
        g.group.toLowerCase().includes(q) ||
        g.side.toLowerCase().includes(q)
    );
  }, [guests, search]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (guests.length >= 400) {
      onError("Maximum 400 guests supported.");
      return;
    }
    const nextId = `G${String(guests.length + 1).padStart(3, "0")}`;
    const newGuest: Guest = {
      id: nextId,
      name: name.trim(),
      side,
      group: group.trim() || "General",
      age_group: ageGroup,
      vip,
    };
    onChange([...guests, newGuest]);
    setName("");
    setVip(false);
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseGuestsCsv(text);
      if (parsed.length > 400) {
        onError(`CSV has ${parsed.length} guests; maximum is 400.`);
        return;
      }
      onChange(parsed);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to parse guest CSV.");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="panel-title">Guest Roster ({guests.length} / 400)</h2>
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <input
            type="text"
            placeholder="Search name, ID, family..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              padding: "7px 10px",
              borderRadius: "8px",
              border: "1px solid var(--border)",
              fontSize: "0.84rem",
            }}
          />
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
            <Upload size={14} /> Import Guests CSV
          </button>
        </div>
      </div>

      <form className="form-row" onSubmit={handleAdd}>
        <div className="field">
          <label>Guest Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Vikramaditya Rao"
            required
          />
        </div>
        <div className="field">
          <label>Side</label>
          <select value={side} onChange={(e) => setSide(e.target.value as Side)}>
            <option value="bride">Bride</option>
            <option value="groom">Groom</option>
            <option value="mutual">Mutual</option>
          </select>
        </div>
        <div className="field">
          <label>Family / Circle</label>
          <input value={group} onChange={(e) => setGroup(e.target.value)} />
        </div>
        <div className="field">
          <label>Age Group</label>
          <select
            value={ageGroup}
            onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
          >
            <option value="elder">Elder</option>
            <option value="adult">Adult</option>
            <option value="youth">Youth</option>
            <option value="child">Child</option>
          </select>
        </div>
        <div className="field" style={{ maxWidth: "90px" }}>
          <label>VIP</label>
          <select
            value={vip ? "yes" : "no"}
            onChange={(e) => setVip(e.target.value === "yes")}
          >
            <option value="no">No</option>
            <option value="yes">Yes</option>
          </select>
        </div>
        <button type="submit" className="btn btn-primary">
          <Plus size={15} /> Add Guest
        </button>
      </form>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Side</th>
              <th>Family / Group</th>
              <th>Age</th>
              <th>VIP</th>
              <th>Dietary</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((g) => (
              <tr key={g.id}>
                <td>{g.id}</td>
                <td style={{ fontWeight: 600 }}>{g.name}</td>
                <td>
                  <span className={`badge badge-${g.side}`}>{g.side}</span>
                </td>
                <td>{g.group}</td>
                <td>{g.age_group}</td>
                <td>{g.vip ? <span className="badge badge-vip">VIP</span> : "—"}</td>
                <td>{g.dietary || "—"}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onChange(guests.filter((item) => item.id !== g.id))}
                    title="Remove guest"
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
