import { useMemo, useRef, useState } from "react";
import {
  Heart,
  MapPin,
  Plus,
  ShieldAlert,
  Sparkles,
  Upload,
  Utensils,
  X,
} from "lucide-react";
import {
  VALID_ZONES,
  ZONE_LABELS,
  type ConstraintRule,
  type ConstraintType,
  type Guest,
  type ZoneType,
} from "../types/solver";
import { analyzeSmartInsights } from "../utils/semanticInsights";
import { ScrollReveal } from "./ScrollReveal";
import { CardCorners } from "./WeddingDecor";

interface RulesStepProps {
  guests: Guest[];
  constraints: ConstraintRule[];
  onAddRule: (rule: ConstraintRule) => void;
  onAddRules: (rules: ConstraintRule[]) => void;
  onAutoApplySmartRules: () => number;
  onRemoveRule: (ruleId: string) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
}

function parseCsvLine(line: string): string[] {
  const cols: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cols.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cols.push(current.trim());
  return cols;
}

function parseConditionType(raw: string): ConstraintType | null {
  const norm = raw.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  if (norm === "must separate" || norm === "grudge") return "must_separate";
  if (norm === "must sit together" || norm === "couple") return "must_sit_together";
  if (norm === "prefer together" || norm === "soft bond") return "prefer_together";
  if (norm === "zone preference" || norm === "zone") return "zone_preference";
  return null;
}

function parseZoneName(raw: string): ZoneType | null {
  const norm = raw.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  if (norm === "mandap front") return "mandap_front";
  if (norm === "bride pavilion" || norm === "family wing") return "bride_pavilion";
  if (norm === "groom pavilion") return "groom_pavilion";
  if (
    norm === "buffet zone" ||
    norm === "central courtyard" ||
    norm === "general" ||
    norm === "buffet proximity" ||
    norm === "near buffet" ||
    norm === "buffet"
  ) {
    return "buffet_zone";
  }
  if (norm === "garden lounge" || norm === "friends lounge") return "garden_lounge";
  return null;
}

function parsePriorityWeight(raw: string): number {
  const norm = raw.trim().toLowerCase();
  if (!norm) return 50;
  if (norm === "high" || norm === "must" || norm === "vip") return 100;
  if (norm === "medium" || norm === "normal") return 50;
  if (norm === "low") return 20;
  const num = Number(norm);
  return Number.isFinite(num) && num >= 0 ? Math.min(1000, num) : 50;
}

function formatGuestOption(g: Guest): string {
  const rel = (g.relation || g.role || "").trim();
  const sideLabel = g.side.charAt(0).toUpperCase() + g.side.slice(1);
  if (rel) {
    return `${g.name} — ${rel} (${g.id})`;
  }
  return `${g.name} • ${sideLabel} (${g.id})`;
}

const RELATION_PRESETS: Array<{
  label: string;
  type: ConstraintType;
  zone?: ZoneType;
  weight: number;
  reason: string;
}> = [
  {
    label: "Grandparents / Married Couple",
    type: "must_sit_together",
    weight: 100,
    reason: "Grandparents / Married Couple",
  },
  {
    label: "Caretaker & Elder",
    type: "must_sit_together",
    weight: 100,
    reason: "Caretaker & Elder",
  },
  {
    label: "Family Dispute",
    type: "must_separate",
    weight: 100,
    reason: "Family Dispute",
  },
  {
    label: "Near Buffet (Elderly)",
    type: "zone_preference",
    zone: "buffet_zone",
    weight: 90,
    reason: "Near Buffet (Elderly)",
  },
];

export function RulesStep({
  guests,
  constraints,
  onAddRule,
  onAddRules,
  onAutoApplySmartRules,
  onRemoveRule,
  onPrevStep,
  onNextStep,
}: RulesStepProps) {
  const [ruleType, setRuleType] = useState<ConstraintType | "">("");
  const [guestA, setGuestA] = useState("");
  const [guestB, setGuestB] = useState("");
  const [guestAQuery, setGuestAQuery] = useState("");
  const [guestBQuery, setGuestBQuery] = useState("");
  const [targetZone, setTargetZone] = useState<ZoneType | "">("");
  const [weight, setWeight] = useState(25);
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const rulesFileRef = useRef<HTMLInputElement | null>(null);

  const isSoftRule = ruleType === "prefer_together" || ruleType === "zone_preference";

  const guestMap = useMemo(() => {
    const map = new Map<string, Guest>();
    for (const g of guests) map.set(g.id, g);
    return map;
  }, [guests]);

  const canSubmit = Boolean(
    ruleType &&
      guestA &&
      guestMap.has(guestA) &&
      (ruleType === "zone_preference"
        ? Boolean(targetZone)
        : Boolean(guestB && guestMap.has(guestB) && guestA !== guestB))
  );

  const preAddWarning = useMemo(() => {
    const gA = guestMap.get(guestA);
    const gB = ruleType !== "zone_preference" ? guestMap.get(guestB) : undefined;
    if (!gA || !gB) return null;

    if (
      ruleType === "must_separate" &&
      gA.fixed_table_id &&
      gA.fixed_table_id === gB.fixed_table_id
    ) {
      return `Pinned Table Conflict: ${gA.name} (${gA.id}) and ${gB.name} (${gB.id}) are both locked to ${gA.fixed_table_id}, so 'must_separate' cannot be satisfied.`;
    }

    if (ruleType === "must_sit_together") {
      if (
        gA.fixed_table_id &&
        gB.fixed_table_id &&
        gA.fixed_table_id !== gB.fixed_table_id
      ) {
        return `Pinned Table Conflict: ${gA.name} (${gA.fixed_table_id}) and ${gB.name} (${gB.fixed_table_id}) are locked to different tables, so 'must_sit_together' cannot be satisfied.`;
      }

      // Check connected component size if gA and gB are merged
      const adj = new Map<string, Set<string>>();
      for (const r of constraints) {
        if (r.type === "must_sit_together" && r.guest_b) {
          if (!adj.has(r.guest_a)) adj.set(r.guest_a, new Set());
          if (!adj.has(r.guest_b)) adj.set(r.guest_b, new Set());
          adj.get(r.guest_a)!.add(r.guest_b);
          adj.get(r.guest_b)!.add(r.guest_a);
        }
      }
      if (!adj.has(gA.id)) adj.set(gA.id, new Set());
      if (!adj.has(gB.id)) adj.set(gB.id, new Set());
      adj.get(gA.id)!.add(gB.id);
      adj.get(gB.id)!.add(gA.id);

      const visited = new Set<string>();
      const queue = [gA.id];
      while (queue.length > 0) {
        const curr = queue.pop()!;
        if (visited.has(curr)) continue;
        visited.add(curr);
        for (const nxt of adj.get(curr) ?? []) {
          if (!visited.has(nxt)) queue.push(nxt);
        }
      }
      if (visited.size > 10) {
        return `Capacity Overflow Chain: Merging ${gA.id} and ${gB.id} creates a 'must_sit_together' group of ${visited.size} guests, exceeding the 10-seat table limit.`;
      }
    }

    return null;
  }, [constraints, guestA, guestB, guestMap, ruleType]);

  const filteredGuestsA = useMemo(() => {
    const q = guestAQuery.trim().toLowerCase();
    if (!q) return guests;
    return guests.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.id.toLowerCase().includes(q) ||
        (g.group ?? "").toLowerCase().includes(q)
    );
  }, [guests, guestAQuery]);

  const filteredGuestsB = useMemo(() => {
    const q = guestBQuery.trim().toLowerCase();
    if (!q) return guests;
    return guests.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.id.toLowerCase().includes(q) ||
        (g.group ?? "").toLowerCase().includes(q)
    );
  }, [guests, guestBQuery]);

  const hardRules = useMemo(
    () =>
      constraints.filter(
        (r) => r.type === "must_separate" || r.type === "must_sit_together"
      ),
    [constraints]
  );

  const softRules = useMemo(
    () =>
      constraints.filter(
        (r) => r.type === "prefer_together" || r.type === "zone_preference"
      ),
    [constraints]
  );

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!ruleType) {
      setFormError("Please select a rule type.");
      return;
    }

    if (!guestA || !guestMap.has(guestA)) {
      setFormError("Please select a valid primary guest.");
      return;
    }

    if (ruleType === "zone_preference") {
      if (!targetZone) {
        setFormError("Please select a target hall zone.");
        return;
      }
    } else {
      if (!guestB || !guestMap.has(guestB)) {
        setFormError("Please select a valid second guest.");
        return;
      }
      if (guestA === guestB) {
        setFormError("Guest A and Guest B must be different people.");
        return;
      }
    }

    const id = `RULE_${Date.now().toString(36).toUpperCase()}_${constraints.length + 1}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const newRule: ConstraintRule =
      ruleType === "zone_preference"
        ? {
            id,
            type: ruleType,
            guest_a: guestA,
            target_zone: targetZone as ZoneType,
            weight,
            reason: reason.trim() || null,
          }
        : {
            id,
            type: ruleType,
            guest_a: guestA,
            guest_b: guestB,
            weight,
            reason: reason.trim() || null,
          };

    onAddRule(newRule);
    setRuleType("");
    setGuestA("");
    setGuestB("");
    setTargetZone("");
    setReason("");
    setGuestAQuery("");
    setGuestBQuery("");
  }

  const smartInsights = useMemo(() => analyzeSmartInsights(guests), [guests]);

  function handleAutoApplySmart() {
    setFormError(null);
    const count = onAutoApplySmartRules();
    setImportStatus(
      count > 0
        ? `Applied ${count} smart Buffet & VIP zone rule(s).`
        : "All detected Grandparents / VIP Elders already have zone rules."
    );
  }

  async function handleImportRulesCsv(e: React.ChangeEvent<HTMLInputElement>) {
    setFormError(null);
    setImportStatus(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) throw new Error("Rules CSV must contain a header and at least one row");

      const headers = parseCsvLine(lines[0]).map((h) =>
        h.trim().toLowerCase().replace(/[_/\\-]+/g, " ").replace(/\s+/g, " ")
      );
      const findCol = (aliases: string[]): number => headers.findIndex((h) => aliases.includes(h));

      const condCol = findCol(["condition", "rule type", "type"]);
      const g1IdCol = findCol(["guest a id", "guest 1", "guest a", "guest"]);
      const g1NameCol = findCol(["guest a name", "guest 1 name"]);
      const g2IdCol = findCol([
        "guest b id",
        "guest 2 or zone",
        "guest 2",
        "guest b",
        "zone",
        "target zone",
      ]);
      const g2NameCol = findCol(["guest b name", "guest 2 name"]);
      const zoneCol = findCol(["target zone", "zone", "guest 2 or zone"]);
      const prioCol = findCol(["priority", "weight"]);
      const reasonCol = findCol(["reason", "note", "notes", "relation"]);

      const byName = new Map<string, Guest>();
      for (const g of guests) {
        byName.set(g.name.trim().toLowerCase(), g);
      }

      const resolveGuest = (idOrName: string, nameFallback = ""): Guest | undefined => {
        const cleaned = idOrName.trim();
        if (cleaned) {
          const hit = guestMap.get(cleaned) ?? byName.get(cleaned.toLowerCase());
          if (hit) return hit;
        }
        const fb = nameFallback.trim();
        if (fb) return guestMap.get(fb) ?? byName.get(fb.toLowerCase());
        return undefined;
      };

      const imported: ConstraintRule[] = [];
      let skipped = 0;

      lines.slice(1).forEach((line, idx) => {
        const cols = parseCsvLine(line);
        const rawCond = cols[condCol >= 0 ? condCol : 0] ?? "";
        const rawG1 = cols[g1IdCol >= 0 ? g1IdCol : 1] ?? "";
        const rawG1Name = g1NameCol >= 0 ? (cols[g1NameCol] ?? "") : "";
        const rawG2 = cols[g2IdCol >= 0 ? g2IdCol : 2] ?? "";
        const rawG2Name = g2NameCol >= 0 ? (cols[g2NameCol] ?? "") : "";
        const rawZone = zoneCol >= 0 ? (cols[zoneCol] ?? "") : "";
        const rawPrio = prioCol >= 0 ? (cols[prioCol] ?? "") : "";
        const rawReason = reasonCol >= 0 ? (cols[reasonCol] ?? "") : "";

        const cond = parseConditionType(rawCond);
        const ga = resolveGuest(rawG1, rawG1Name);
        if (!cond || !ga) {
          skipped += 1;
          return;
        }

        const ruleId = `CSV_RULE_${Date.now().toString(36).toUpperCase()}_${idx + 1}`;
        const w = parsePriorityWeight(rawPrio);
        const note = rawReason.trim() || null;

        if (cond === "zone_preference") {
          const z = parseZoneName(rawZone) ?? parseZoneName(rawG2) ?? parseZoneName(rawG2Name);
          if (!z) {
            skipped += 1;
            return;
          }
          imported.push({
            id: ruleId,
            type: cond,
            guest_a: ga.id,
            target_zone: z,
            weight: w,
            reason: note,
          });
        } else {
          const gb = resolveGuest(rawG2, rawG2Name);
          if (!gb || gb.id === ga.id) {
            skipped += 1;
            return;
          }
          imported.push({
            id: ruleId,
            type: cond,
            guest_a: ga.id,
            guest_b: gb.id,
            weight: w,
            reason: note,
          });
        }
      });

      if (imported.length > 0) {
        onAddRules(imported);
      }
      setImportStatus(
        `Imported ${imported.length} rule(s)${skipped > 0 ? ` (${skipped} unmatched/skipped)` : ""}.`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to parse Rules CSV");
    } finally {
      e.target.value = "";
    }
  }

  function guestLabel(id: string | null | undefined): string {
    if (!id) return "—";
    const g = guestMap.get(id);
    return g ? `${g.name} (${g.id})` : id;
  }

  return (
    <section className="space-y-6">
      {/* Visual Rule Builder */}
      <ScrollReveal delayMs={0} variant="curtain">
        <div className="relative rounded-2xl border border-gold/45 bg-ivory-card p-6 shadow-sm">
          <CardCorners />
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-maroon">
            Constraint &amp; Affinity Rule Builder
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={rulesFileRef}
              type="file"
              accept=".csv"
              onChange={handleImportRulesCsv}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => rulesFileRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gold/50 bg-ivory px-3 py-1.5 text-xs font-semibold text-maroon transition hover:bg-gold/10"
            >
              <Upload className="h-3.5 w-3.5" />
              Import Rules CSV
            </button>
            {(smartInsights.buffetElders.length > 0 || smartInsights.vipMandap.length > 0) && (
              <button
                type="button"
                onClick={handleAutoApplySmart}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
              >
                <Utensils className="h-3.5 w-3.5" />
                Auto-Apply Smart Buffet &amp; VIP Rules (
                {smartInsights.buffetElders.length + smartInsights.vipMandap.length})
              </button>
            )}
          </div>
        </div>

        {importStatus && (
          <div className="mb-3 rounded-lg border border-emerald/40 bg-emerald/10 px-3 py-2 text-xs font-medium text-emerald">
            {importStatus}
          </div>
        )}

        {formError && (
          <div className="mb-3 rounded-lg border border-crimson/40 bg-crimson/10 px-3 py-2 text-xs font-medium text-crimson">
            {formError}
          </div>
        )}

        {preAddWarning && (
          <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-500/50 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-crimson" />
            <span>{preAddWarning}</span>
          </div>
        )}

        {/* Quick Relation Presets */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-charcoal/65">Quick Relation Presets:</span>
          {RELATION_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setRuleType(preset.type);
                if (preset.zone) setTargetZone(preset.zone);
                setWeight(preset.weight);
                setReason(preset.reason);
              }}
              className="cursor-pointer rounded-full border border-gold/45 bg-ivory px-2.5 py-1 text-[11px] font-semibold text-maroon transition hover:bg-gold/15"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-3 sm:grid-cols-6">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-charcoal/70">Rule Type</label>
            <select
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value as ConstraintType | "")}
              className="w-full rounded-lg border border-gold/40 bg-white px-3 py-2 text-sm focus:border-maroon focus:outline-none"
            >
              <option value="">Select rule type...</option>
              <option value="must_separate">Hard Grudge (must_separate)</option>
              <option value="must_sit_together">Hard Couple/Family (must_sit_together)</option>
              <option value="prefer_together">Soft Bond (prefer_together)</option>
              <option value="zone_preference">Zone Preference (zone_preference)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-charcoal/70">Guest A</label>
            <input
              type="text"
              placeholder="Filter Guest A (name or G001)..."
              value={guestAQuery}
              onChange={(e) => {
                const q = e.target.value;
                setGuestAQuery(q);
                const lower = q.trim().toLowerCase();
                if (lower) {
                  const firstMatch = guests.find(
                    (g) =>
                      g.name.toLowerCase().includes(lower) ||
                      g.id.toLowerCase().includes(lower)
                  );
                  if (firstMatch) setGuestA(firstMatch.id);
                }
              }}
              className="mb-1.5 w-full rounded-lg border border-gold/35 bg-ivory px-2.5 py-1.5 text-xs focus:border-maroon focus:outline-none"
            />
            <select
              value={guestA}
              onChange={(e) => setGuestA(e.target.value)}
              className="w-full rounded-lg border border-gold/40 bg-white px-3 py-2 text-sm focus:border-maroon focus:outline-none"
            >
              <option value="">Select Guest A...</option>
              {filteredGuestsA.map((g) => (
                <option key={g.id} value={g.id}>
                  {formatGuestOption(g)}
                </option>
              ))}
            </select>
          </div>

          {ruleType === "zone_preference" ? (
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-charcoal/70">
                Target Hall Zone
              </label>
              <select
                value={targetZone}
                onChange={(e) => setTargetZone(e.target.value as ZoneType | "")}
                className="w-full rounded-lg border border-gold/40 bg-white px-3 py-2 text-sm focus:border-maroon focus:outline-none"
              >
                <option value="">Select target zone...</option>
                {VALID_ZONES.map((z) => (
                  <option key={z} value={z}>
                    {ZONE_LABELS[z].label} ({z})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-charcoal/70">Guest B</label>
              <input
                type="text"
                placeholder="Filter Guest B (name or G002)..."
                value={guestBQuery}
                onChange={(e) => {
                  const q = e.target.value;
                  setGuestBQuery(q);
                  const lower = q.trim().toLowerCase();
                  if (lower) {
                    const firstMatch = guests.find(
                      (g) =>
                        g.name.toLowerCase().includes(lower) ||
                        g.id.toLowerCase().includes(lower)
                    );
                    if (firstMatch) setGuestB(firstMatch.id);
                  }
                }}
                className="mb-1.5 w-full rounded-lg border border-gold/35 bg-ivory px-2.5 py-1.5 text-xs focus:border-maroon focus:outline-none"
              />
              <select
                value={guestB}
                onChange={(e) => setGuestB(e.target.value)}
                className="w-full rounded-lg border border-gold/40 bg-white px-3 py-2 text-sm focus:border-maroon focus:outline-none"
              >
                <option value="">Select Guest B...</option>
                {filteredGuestsB.map((g) => (
                  <option key={g.id} value={g.id}>
                    {formatGuestOption(g)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isSoftRule && (
            <div className="sm:col-span-1">
              <label className="mb-1 block text-xs font-semibold text-charcoal/70">Weight</label>
              <input
                type="number"
                min={0}
                max={1000}
                step={1}
                value={weight}
                onChange={(e) => setWeight(Number(e.target.value))}
                className="w-full rounded-lg border border-gold/40 bg-white px-3 py-2 text-sm focus:border-maroon focus:outline-none"
              />
            </div>
          )}

          <div className={isSoftRule ? "sm:col-span-4" : "sm:col-span-5"}>
            <label className="mb-1 block text-xs font-semibold text-charcoal/70">
              Relation / Reason (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Grandparents / Married Couple, Caretaker & Elder, Near Buffet..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-gold/40 bg-white px-3 py-2 text-sm focus:border-maroon focus:outline-none"
            />
          </div>

          <div className="flex items-end sm:col-span-1">
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-maroon px-4 py-2 text-sm font-semibold text-ivory transition hover:bg-maroon-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Add Rule
            </button>
          </div>
        </form>
        </div>
      </ScrollReveal>

      {/* Hard vs Soft Rule Pills */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Hard Constraints */}
        <ScrollReveal delayMs={120} variant="bloom">
          <div className="relative rounded-2xl border border-gold/45 bg-gradient-to-br from-ivory-card to-blush/35 p-5 shadow-sm">
            <CardCorners />
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display flex items-center gap-2 text-base font-bold text-maroon">
                <ShieldAlert className="h-4 w-4 text-crimson" />
                Hard Constraints ({hardRules.length})
              </h3>
              <span className="rounded-full bg-blush px-2.5 py-0.5 text-[11px] font-semibold text-crimson">
                Zero Tolerance
              </span>
            </div>
            <div className="flex max-h-80 flex-wrap gap-2 overflow-auto pr-1">
              {hardRules.length === 0 ? (
                <p className="text-xs text-charcoal/55">No hard constraints configured.</p>
              ) : (
                hardRules.map((rule) => {
                  const isSep = rule.type === "must_separate";
                  return (
                    <div
                      key={rule.id}
                      className={`animate-pill-in inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shadow-2xs ${
                        isSep
                          ? "border-crimson/35 bg-blush/70 text-crimson"
                          : "border-emerald/35 bg-emerald/10 text-emerald"
                      }`}
                    >
                      {isSep ? (
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Heart className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>
                        <strong>{isSep ? "Separate:" : "Together:"}</strong> {guestLabel(rule.guest_a)}{" "}
                        {isSep ? "≠" : "&"} {guestLabel(rule.guest_b)}
                        {rule.reason ? ` — ${rule.reason}` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveRule(rule.id)}
                        aria-label={`Delete rule ${rule.id}`}
                        className="cursor-pointer rounded-full p-0.5 transition hover:bg-black/10"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </ScrollReveal>

        {/* Soft Preferences */}
        <ScrollReveal delayMs={200} variant="bloom">
          <div className="relative rounded-2xl border border-gold/45 bg-gradient-to-br from-ivory-card to-gold/15 p-5 shadow-sm">
            <CardCorners />
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display flex items-center gap-2 text-base font-bold text-maroon">
                <Sparkles className="h-4 w-4 text-gold" />
                Soft Preferences ({softRules.length})
              </h3>
              <span className="rounded-full bg-gold/25 px-2.5 py-0.5 text-[11px] font-semibold text-maroon-dark">
                Affinity Weighted
              </span>
            </div>
            <div className="flex max-h-80 flex-wrap gap-2 overflow-auto pr-1">
              {softRules.length === 0 ? (
                <p className="text-xs text-charcoal/55">No soft preferences configured.</p>
              ) : (
                softRules.map((rule) => {
                  const isZone = rule.type === "zone_preference";
                  return (
                    <div
                      key={rule.id}
                      className={`animate-pill-in inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shadow-2xs ${
                        isZone
                          ? "border-gold/55 bg-gold/20 text-maroon-dark"
                          : "border-maroon/25 bg-blush/50 text-maroon"
                      }`}
                    >
                      {isZone ? (
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>
                        {isZone ? (
                          <>
                            <strong>Zone:</strong> {guestLabel(rule.guest_a)} &rarr;{" "}
                            {ZONE_LABELS[rule.target_zone as ZoneType]?.label ?? rule.target_zone}{" "}
                            (w:{rule.weight})
                            {rule.reason ? ` — ${rule.reason}` : ""}
                          </>
                        ) : (
                          <>
                            <strong>Prefer:</strong> {guestLabel(rule.guest_a)} +{" "}
                            {guestLabel(rule.guest_b)} (w:{rule.weight})
                            {rule.reason ? ` — ${rule.reason}` : ""}
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveRule(rule.id)}
                        aria-label={`Delete rule ${rule.id}`}
                        className="cursor-pointer rounded-full p-0.5 transition hover:bg-black/10"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </ScrollReveal>
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onPrevStep}
          className="cursor-pointer rounded-lg border border-gold/50 bg-ivory-card px-4 py-2 text-sm font-semibold text-maroon transition hover:bg-gold/10"
        >
          &larr; Back to Guests
        </button>
        <button
          type="button"
          onClick={onNextStep}
          className="cursor-pointer rounded-lg bg-maroon px-5 py-2 text-sm font-semibold text-ivory transition hover:bg-maroon-dark"
        >
          Continue to Floor Plan &rarr;
        </button>
      </div>
    </section>
  );
}
