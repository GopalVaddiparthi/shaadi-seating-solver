import type {
  AgeGroup,
  ConstraintRule,
  Guest,
  RuleType,
  Side,
  SolveResponse,
  TableZone,
} from "./types";

function parseCsvLines(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(current.trim());
      current = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(current.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      current = "";
    } else {
      current += ch;
    }
  }

  if (current.length > 0 || row.length > 0) {
    row.push(current.trim());
    if (row.some((cell) => cell.length > 0)) {
      rows.push(row);
    }
  }
  return rows;
}

export function parseGuestsCsv(csvText: string): Guest[] {
  const rows = parseCsvLines(csvText);
  if (rows.length < 2) {
    throw new Error("Guest CSV must contain a header row and at least one guest.");
  }

  const header = rows[0].map((h) => h.toLowerCase());
  const idx = (name: string) => header.indexOf(name);

  const guests: Guest[] = [];
  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    const id = cols[idx("id")] || `G${r}`;
    const name = cols[idx("name")] || `Guest ${r}`;
    const rawSide = (cols[idx("side")] || "mutual").toLowerCase();
    const side: Side =
      rawSide === "bride" || rawSide === "groom" ? rawSide : "mutual";
    const group = cols[idx("group")] || "General";
    const rawAge = (cols[idx("age_group")] || "adult").toLowerCase();
    const age_group: AgeGroup =
      rawAge === "elder" || rawAge === "youth" || rawAge === "child"
        ? rawAge
        : "adult";
    const rawVip = (cols[idx("vip")] || "false").toLowerCase();
    const vip = rawVip === "true" || rawVip === "1" || rawVip === "yes";
    const dietary = cols[idx("dietary")] || null;
    const notes = cols[idx("notes")] || null;

    guests.push({
      id,
      name,
      side,
      group,
      age_group,
      vip,
      dietary,
      notes,
    });
  }
  return guests;
}

export function parseRulesCsv(csvText: string): ConstraintRule[] {
  const rows = parseCsvLines(csvText);
  if (rows.length < 2) {
    throw new Error("Rules CSV must contain a header row and at least one rule.");
  }

  const header = rows[0].map((h) => h.toLowerCase());
  const idx = (name: string) => header.indexOf(name);

  const rules: ConstraintRule[] = [];
  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    const type = cols[idx("type")] as RuleType;
    const guest_a = cols[idx("guest_a")];
    const guest_b = cols[idx("guest_b")] || null;
    const target_zone = (cols[idx("target_zone")] || null) as TableZone | null;
    const weight = Number(cols[idx("weight")] || "10") || 10.0;
    const reason = cols[idx("reason")] || null;

    if (!type || !guest_a) continue;

    rules.push({
      id: `R${String(r).padStart(2, "0")}`,
      type,
      guest_a,
      guest_b,
      target_zone,
      weight,
      reason,
    });
  }
  return rules;
}

export function exportSeatingCsv(response: SolveResponse): string {
  const lines = [
    "table_id,table_label,zone,guest_id,guest_name,side,group,age_group,vip,dietary",
  ];
  for (const assignment of response.assignments) {
    for (const g of assignment.guests) {
      const escape = (v: string | null | undefined) =>
        `"${String(v ?? "").replace(/"/g, '""')}"`;
      lines.push(
        [
          escape(assignment.table.id),
          escape(assignment.table.label),
          escape(assignment.table.zone),
          escape(g.id),
          escape(g.name),
          escape(g.side),
          escape(g.group),
          escape(g.age_group),
          g.vip ? "true" : "false",
          escape(g.dietary),
        ].join(",")
      );
    }
  }
  return lines.join("\n");
}
