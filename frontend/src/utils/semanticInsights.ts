import type { ConstraintRule, Guest, SideType, Table } from "../types/solver";

const VIP_KEYWORDS = [
  "vip",
  "father",
  "mother",
  "parents",
  "chief guest",
  "priest",
  "purohit",
  "mentor",
  "grandfather",
  "grandmother",
  "dada",
  "dadi",
  "nana",
  "nani",
  "thatha",
  "ammamma",
];

const BUFFET_ELDER_KEYWORDS = [
  "grandparent",
  "elder",
  "grandfather",
  "grandmother",
  "dada",
  "dadi",
  "nana",
  "nani",
  "thatha",
  "ammamma",
  "wheelchair",
  "near buffet",
  "buffet",
  "mobility",
  "senior",
];

export function inferSideFromRelation(relation: string): SideType {
  const lower = relation.trim().toLowerCase();
  if (lower.includes("bride")) return "bride";
  if (lower.includes("groom")) return "groom";
  return "both";
}

export function shouldAutoTagVip(relation: string, notes: string): boolean {
  const combined = `${relation} ${notes}`.toLowerCase();
  return VIP_KEYWORDS.some((kw) => combined.includes(kw));
}

export function isBuffetElderGuest(g: Guest): boolean {
  const combined = `${g.relation ?? ""} ${g.role ?? ""} ${g.notes ?? ""} ${g.special_note ?? ""}`.toLowerCase();
  return BUFFET_ELDER_KEYWORDS.some((kw) => combined.includes(kw));
}

export interface SmartInsightsSummary {
  buffetElders: Guest[];
  vipMandap: Guest[];
  caretakerCount: number;
}

export function analyzeSmartInsights(guests: Guest[]): SmartInsightsSummary {
  const buffetElders: Guest[] = [];
  const vipMandap: Guest[] = [];
  let caretakerCount = 0;

  for (const g of guests) {
    const combined = `${g.relation ?? ""} ${g.role ?? ""} ${g.notes ?? ""} ${g.special_note ?? ""}`.toLowerCase();
    if (
      combined.includes("caretaker") ||
      combined.includes("attendant") ||
      combined.includes("helper")
    ) {
      caretakerCount += 1;
    }

    if (isBuffetElderGuest(g)) {
      buffetElders.push(g);
    } else if (g.vip) {
      vipMandap.push(g);
    }
  }

  return { buffetElders, vipMandap, caretakerCount };
}

export function buildSmartZoneRules(
  guests: Guest[],
  tables: Table[],
  existingConstraints: ConstraintRule[]
): ConstraintRule[] {
  const tableZoneMap = new Map<string, string>();
  for (const t of tables) tableZoneMap.set(t.id, t.zone);

  const existingZoneGuestIds = new Set(
    existingConstraints
      .filter((r) => r.type === "zone_preference")
      .map((r) => r.guest_a)
  );

  const insights = analyzeSmartInsights(guests);
  const rulesToAdd: ConstraintRule[] = [];
  const stamp = Date.now().toString(36).toUpperCase();

  for (const g of insights.buffetElders) {
    if (existingZoneGuestIds.has(g.id)) continue;
    if (g.fixed_table_id && tableZoneMap.get(g.fixed_table_id) !== "buffet_zone") continue;
    existingZoneGuestIds.add(g.id);
    rulesToAdd.push({
      id: `SMART_BUFFET_${g.id}_${stamp}`,
      type: "zone_preference",
      guest_a: g.id,
      target_zone: "buffet_zone",
      weight: 90,
      reason: `${g.relation || g.role || "Elder"} — Near Royal Buffet`,
    });
  }

  for (const g of insights.vipMandap) {
    if (existingZoneGuestIds.has(g.id)) continue;
    if (g.fixed_table_id && tableZoneMap.get(g.fixed_table_id) !== "mandap_front") continue;
    existingZoneGuestIds.add(g.id);
    rulesToAdd.push({
      id: `SMART_VIP_${g.id}_${stamp}`,
      type: "zone_preference",
      guest_a: g.id,
      target_zone: "mandap_front",
      weight: 80,
      reason: `${g.relation || g.role || "VIP"} — Mandap Front View`,
    });
  }

  return rulesToAdd;
}
