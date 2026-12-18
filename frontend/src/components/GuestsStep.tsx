import { useMemo, useRef, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
} from "lucide-react";
import { ScrollReveal } from "./ScrollReveal";
import { CardCorners } from "./WeddingDecor";
import {
  BloomingLotusBadge,
  CuteBrideBadge,
  GrandparentElderBadge,
  GroomSafaBadge,
  RoyalRosetteSealBadge,
} from "./WeddingIcons";
import { type Guest, type SideType, type Table } from "../types/solver";

const MAX_ROSTER_GUESTS = 400;

interface PywebviewSaveResult {
  saved?: boolean;
  path?: string;
  cancelled?: boolean;
  error?: string;
}

declare global {
  interface Window {
    pywebview?: {
      api?: {
        save_file?: (filename: string, content: string) => Promise<PywebviewSaveResult>;
      };
    };
  }
}
import {
  analyzeSmartInsights,
  inferSideFromRelation,
  isBuffetElderGuest,
  shouldAutoTagVip,
} from "../utils/semanticInsights";

interface GuestsStepProps {
  guests: Guest[];
  tables: Table[];
  onAddGuest: (guest: Guest) => void;
  onRemoveGuest: (guestId: string) => void;
  onReplaceGuests: (guests: Guest[]) => void;
  onAutoApplySmartRules: () => number;
  onClearAll: () => void;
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

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[_/\\-]+/g, " ").replace(/\s+/g, " ");
}

function parseSide(raw: string, relationFallback: string): SideType {
  const s = raw.trim().toLowerCase();
  if (s === "bride") return "bride";
  if (s === "groom") return "groom";
  if (s === "both" || s === "mutual") return "both";
  return inferSideFromRelation(relationFallback);
}

function parseBool(raw: string): boolean {
  const s = raw.trim().toLowerCase();
  return s === "true" || s === "yes" || s === "1" || s === "y";
}

export function GuestsStep({
  guests,
  tables,
  onAddGuest,
  onRemoveGuest,
  onReplaceGuests,
  onAutoApplySmartRules,
  onClearAll,
  onNextStep,
}: GuestsStepProps) {
  const [name, setName] = useState("");
  const [side, setSide] = useState<SideType>("bride");
  const [group, setGroup] = useState("");
  const [role, setRole] = useState("");
  const [vip, setVip] = useState(false);
  const [dietary, setDietary] = useState("");
  const [specialNote, setSpecialNote] = useState("");
  const [fixedTableId, setFixedTableId] = useState("");

  const [search, setSearch] = useState("");
  const [sideFilter, setSideFilter] = useState<"all" | SideType>("all");
  const [vipOnly, setVipOnly] = useState(false);
  const [eldersOnly, setEldersOnly] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [smartApplyMessage, setSmartApplyMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const smartInsights = useMemo(() => analyzeSmartInsights(guests), [guests]);

  const stats = useMemo(() => {
    const bride = guests.filter((g) => g.side === "bride").length;
    const groom = guests.filter((g) => g.side === "groom").length;
    const vipCount = guests.filter((g) => g.vip).length;
    const totalCapacity = tables.reduce((acc, t) => acc + t.capacity, 0);
    return { total: guests.length, bride, groom, vipCount, totalCapacity };
  }, [guests, tables]);

  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      if (sideFilter !== "all" && g.side !== sideFilter) return false;
      if (vipOnly && !g.vip) return false;
      if (eldersOnly && !isBuffetElderGuest(g)) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.id.toLowerCase().includes(q) ||
        (g.group ?? "").toLowerCase().includes(q) ||
        (g.relation ?? g.role ?? "").toLowerCase().includes(q) ||
        (g.notes ?? g.special_note ?? "").toLowerCase().includes(q)
      );
    });
  }, [guests, search, sideFilter, vipOnly, eldersOnly]);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || guests.length >= MAX_ROSTER_GUESTS) return;

    const existingIds = new Set(guests.map((g) => g.id));
    let idx = guests.length + 1;
    let nextId = `G${String(idx).padStart(3, "0")}`;
    while (existingIds.has(nextId)) {
      idx += 1;
      nextId = `G${String(idx).padStart(3, "0")}`;
    }

    const rel = role.trim();
    const note = specialNote.trim();
    onAddGuest({
      id: nextId,
      name: trimmed,
      side,
      group: group.trim() || null,
      relation: rel,
      role: rel,
      vip: vip || shouldAutoTagVip(rel, note),
      dietary: dietary.trim() || null,
      special_note: note,
      notes: note,
      fixed_table_id: fixedTableId || null,
    });
    setName("");
    setGroup("");
    setRole("");
    setVip(false);
    setDietary("");
    setSpecialNote("");
    setFixedTableId("");
  }

  async function saveTextFile(filename: string, content: string, mimeType: string) {
    setSaveNotice(null);
    setImportError(null);
    try {
      const pySave = window.pywebview?.api?.save_file;
      if (pySave) {
        const result = await pySave(filename, content);
        if (result?.saved === true && result.path) {
          setSaveNotice(`Saved to ${result.path}`);
        } else if (result?.cancelled) {
          return;
        } else if (result?.error) {
          setImportError(`Save failed: ${result.error}`);
        }
        return;
      }

      if (typeof window.pywebview !== "undefined") {
        setImportError("Desktop save bridge unavailable");
        return;
      }

      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setSaveNotice(`Downloaded ${filename}`);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : `Failed to save ${filename}`);
    }
  }

  function handleDownloadEasyTemplate() {
    const rows = [
      "Name,Side,Family or Group,Role,VIP,Food,Special Note,Reserved Table",
      "Atharv Desai,Bride,Desai Parivar,Grandparent,Yes,Jain,Near Buffet,",
      "Meera Desai,Bride,Desai Parivar,Bride Parents,Yes,Vegetarian,,T01",
      "Rohan Kapoor,Groom,Kapoor Clan,Groom Parents,Yes,Vegetarian,,T01",
      "Kabir Mehta,Groom,IIT Squad,Cousin,No,Non-Veg,,",
      "Zoya Khan,Mutual,College Friends,Friend,No,Vegan,Sangeet Host,",
    ];
    void saveTextFile("shaadi-easy-guests-template.csv", rows.join("\n"), "text/csv");
  }

  function handleExportJson() {
    void saveTextFile("shaadi-guests.json", JSON.stringify(guests, null, 2), "application/json");
  }

  function handleExportCsv() {
    const header = "id,name,side,group,role,vip,dietary,special_note,fixed_table_id";
    const rows = guests.map((g) =>
      [
        g.id,
        `"${g.name.replace(/"/g, '""')}"`,
        g.side,
        `"${(g.group ?? "").replace(/"/g, '""')}"`,
        `"${(g.role ?? "").replace(/"/g, '""')}"`,
        String(g.vip),
        `"${(g.dietary ?? "").replace(/"/g, '""')}"`,
        `"${(g.special_note ?? "").replace(/"/g, '""')}"`,
        g.fixed_table_id ?? "",
      ].join(",")
    );
    void saveTextFile("shaadi-guests.csv", [header, ...rows].join("\n"), "text/csv");
  }

  async function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(text) as unknown;
        if (!Array.isArray(parsed)) throw new Error("JSON must be an array of Guest objects");
        const normalized: Guest[] = parsed.slice(0, MAX_ROSTER_GUESTS).map((raw, idx) => {
          const item = raw as Record<string, unknown>;
          const rel = String(item.relation ?? item.role ?? "");
          const note = String(item.notes ?? item.special_note ?? "");
          const explicitVip = item.vip !== undefined ? parseBool(String(item.vip)) : false;
          return {
            id: String(item.id ?? `G${String(idx + 1).padStart(3, "0")}`),
            name: String(item.name ?? `Guest ${idx + 1}`),
            side: parseSide(String(item.side ?? ""), rel),
            group: item.group ? String(item.group) : item.family ? String(item.family) : null,
            relation: rel,
            role: rel,
            vip: explicitVip || shouldAutoTagVip(rel, note),
            dietary: item.dietary ? String(item.dietary) : null,
            special_note: note,
            notes: note,
            fixed_table_id: item.fixed_table_id ? String(item.fixed_table_id) : null,
          };
        });
        onReplaceGuests(normalized);
      } else {
        const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
        if (lines.length < 2) throw new Error("CSV must contain a header and at least one guest");

        const rawHeaders = parseCsvLine(lines[0]).map(normalizeHeader);
        const colIdx = (aliases: string[]): number =>
          rawHeaders.findIndex((h) => aliases.includes(h));

        const idCol = colIdx(["id", "guest id"]);
        const nameCol = colIdx(["name", "guest name", "full name"]);
        const sideCol = colIdx(["side", "family side"]);
        const groupCol = colIdx(["family group", "family or group", "family", "group", "circle"]);
        const roleCol = colIdx(["relation", "role", "relationship", "who"]);
        const vipCol = colIdx(["vip"]);
        const foodCol = colIdx(["dietary", "food", "meal", "diet"]);
        const noteCol = colIdx([
          "notes",
          "note",
          "special needs",
          "special note",
          "special notes",
          "requirements",
          "accessibility",
        ]);
        const tableCol = colIdx(["reserved table", "table", "fixed table", "fixed table id"]);

        const imported: Guest[] = lines.slice(1, MAX_ROSTER_GUESTS + 1).map((line, idx) => {
          const cols = parseCsvLine(line);
          const get = (c: number, fallbackIdx?: number): string => {
            if (c >= 0) return cols[c] ?? "";
            if (fallbackIdx !== undefined && nameCol === -1) return cols[fallbackIdx] ?? "";
            return "";
          };

          const rawId = get(idCol, 0).trim();
          const guestName = get(nameCol, 1).trim() || `Guest ${idx + 1}`;
          const rel = get(roleCol).trim();
          const note = get(noteCol).trim();
          const explicitVip = vipCol >= 0 ? parseBool(get(vipCol, 4)) : false;
          return {
            id: rawId || `G${String(idx + 1).padStart(3, "0")}`,
            name: guestName,
            side: parseSide(get(sideCol, 2), rel),
            group: get(groupCol, 3).trim() || null,
            relation: rel,
            role: rel,
            vip: explicitVip || shouldAutoTagVip(rel, note),
            dietary: get(foodCol, 5).trim() || null,
            special_note: note,
            notes: note,
            fixed_table_id: get(tableCol, 6).trim() || null,
          };
        });
        onReplaceGuests(imported);
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Failed to parse import file");
    } finally {
      e.target.value = "";
    }
  }

  return (
    <section className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <ScrollReveal delayMs={0} variant="bloom">
          <div className="gold-shimmer-card relative rounded-2xl border-2 border-gold/45 bg-gradient-to-br from-ivory-card to-blush/35 p-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
            <CardCorners />
            <div className="flex flex-col items-center text-center">
              <BloomingLotusBadge />
              <div className="mt-2 text-[11px] font-bold tracking-wider text-charcoal/65 uppercase">
                Total Guests
              </div>
              <div className="mt-0.5 font-display text-2xl font-bold text-maroon">
                {stats.total}{" "}
                <span className="text-sm font-normal text-charcoal/50">/ {MAX_ROSTER_GUESTS}</span>
              </div>
            </div>
          </div>
        </ScrollReveal>
        <ScrollReveal delayMs={80} variant="bloom">
          <div className="gold-shimmer-card relative rounded-2xl border-2 border-gold/45 bg-gradient-to-br from-ivory-card to-blush/50 p-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
            <CardCorners />
            <div className="flex flex-col items-center text-center">
              <CuteBrideBadge />
              <div className="mt-2 text-[11px] font-bold tracking-wider text-charcoal/65 uppercase">
                Bride Side
              </div>
              <div className="mt-0.5 font-display text-2xl font-bold text-maroon">
                {stats.bride}
              </div>
            </div>
          </div>
        </ScrollReveal>
        <ScrollReveal delayMs={160} variant="bloom">
          <div className="gold-shimmer-card relative rounded-2xl border-2 border-gold/45 bg-gradient-to-br from-ivory-card to-amber-50/80 p-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
            <CardCorners />
            <div className="flex flex-col items-center text-center">
              <GroomSafaBadge />
              <div className="mt-2 text-[11px] font-bold tracking-wider text-charcoal/65 uppercase">
                Groom Side
              </div>
              <div className="mt-0.5 font-display text-2xl font-bold text-charcoal">
                {stats.groom}
              </div>
            </div>
          </div>
        </ScrollReveal>
        <ScrollReveal delayMs={240} variant="bloom">
          <div className="gold-shimmer-card relative rounded-2xl border-2 border-gold/45 bg-gradient-to-br from-ivory-card to-gold/20 p-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
            <CardCorners />
            <div className="flex flex-col items-center text-center">
              <GrandparentElderBadge />
              <div className="mt-2 text-[11px] font-bold tracking-wider text-charcoal/65 uppercase">
                VIP Elders
              </div>
              <div className="mt-0.5 font-display text-2xl font-bold text-gold">
                {stats.vipCount}
              </div>
            </div>
          </div>
        </ScrollReveal>
        <ScrollReveal delayMs={320} variant="bloom" className="col-span-2 sm:col-span-1">
          <div className="gold-shimmer-card relative rounded-2xl border-2 border-gold/45 bg-gradient-to-br from-ivory-card to-emerald/10 p-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
            <CardCorners />
            <div className="flex flex-col items-center text-center">
              <RoyalRosetteSealBadge />
              <div className="mt-2 text-[11px] font-bold tracking-wider text-charcoal/65 uppercase">
                Seats Filled
              </div>
              <div
                className={`mt-0.5 font-display text-xl font-bold ${
                  stats.total > stats.totalCapacity ? "text-crimson" : "text-emerald"
                }`}
              >
                {stats.total} / {stats.totalCapacity}
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>

      {/* Smart Insights Detected Banner */}
      {guests.length > 0 &&
        (smartInsights.buffetElders.length > 0 ||
          smartInsights.vipMandap.length > 0 ||
          smartInsights.caretakerCount > 0) && (
          <ScrollReveal delayMs={120}>
            <div className="relative flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-gold bg-gradient-to-r from-ivory-card via-gold/15 to-blush/30 px-6 py-4 shadow-sm">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 font-display text-base font-bold text-maroon">
                  <Sparkles className="h-4 w-4 text-gold" />
                  Smart Insights Detected from Guest List
                </div>
                <p className="text-xs text-charcoal/80">
                  <strong>{smartInsights.buffetElders.length}</strong> Grandparents / Elderly (Buffet
                  Zone) &bull; <strong>{smartInsights.vipMandap.length}</strong> VIP Elders (Mandap
                  Front) &bull; <strong>{smartInsights.caretakerCount}</strong> Caretaker / Attendant
                  tags
                </p>
                {smartApplyMessage && (
                  <p className="text-xs font-semibold text-emerald">{smartApplyMessage}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const count = onAutoApplySmartRules();
                  setSmartApplyMessage(
                    count > 0
                      ? `Applied ${count} smart Buffet & VIP zone rule(s) to Step 2.`
                      : "All smart Buffet & VIP rules are already applied."
                  );
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-gold bg-maroon px-4 py-2 text-xs font-semibold text-gold-light shadow-sm transition hover:bg-maroon-dark"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Auto-Apply Smart Buffet &amp; VIP Rules
              </button>
            </div>
          </ScrollReveal>
        )}

      {/* Add Guest + Bulk Import/Export */}
      <ScrollReveal delayMs={100} variant="curtain">
        <div className="relative rounded-2xl border border-gold/45 bg-ivory-card p-6 shadow-sm">
          <CardCorners />
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-maroon">Add Guest to Roster</h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json"
              onChange={handleFileImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleDownloadEasyTemplate}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gold/50 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-maroon-dark transition hover:bg-gold/20"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Download Easy CSV Template
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gold/50 bg-ivory px-3 py-1.5 text-xs font-semibold text-maroon transition hover:bg-gold/10"
            >
              <Upload className="h-3.5 w-3.5" />
              Import CSV/JSON
            </button>
            <button
              type="button"
              onClick={onClearAll}
              disabled={guests.length === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-crimson/40 bg-crimson/5 px-3 py-1.5 text-xs font-semibold text-crimson transition hover:bg-crimson/15 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear List
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gold/50 bg-ivory px-3 py-1.5 text-xs font-semibold text-maroon transition hover:bg-gold/10"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gold/50 bg-ivory px-3 py-1.5 text-xs font-semibold text-maroon transition hover:bg-gold/10"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
          </div>
        </div>

        {importError && (
          <div className="mb-3 rounded-lg border border-crimson/40 bg-crimson/10 px-3 py-2 text-xs font-medium text-crimson">
            {importError}
          </div>
        )}

        {saveNotice && (
          <div className="mb-3 rounded-lg border border-emerald/40 bg-emerald/10 px-3 py-2 text-xs font-medium text-emerald">
            {saveNotice}
          </div>
        )}

        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-3 sm:grid-cols-6">
          <input
            type="text"
            required
            placeholder="Full Name (e.g. Meera Sharma)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-gold/40 bg-white px-3 py-2 text-sm focus:border-maroon focus:outline-none sm:col-span-2"
          />
          <select
            value={side}
            onChange={(e) => setSide(e.target.value as SideType)}
            className="rounded-lg border border-gold/40 bg-white px-3 py-2 text-sm focus:border-maroon focus:outline-none"
          >
            <option value="bride">Bride Side</option>
            <option value="groom">Groom Side</option>
            <option value="both">Both / Mutual</option>
          </select>
          <input
            type="text"
            placeholder="Family / Group"
            value={group}
            onChange={(e) => setGroup(e.target.value)}
            className="rounded-lg border border-gold/40 bg-white px-3 py-2 text-sm focus:border-maroon focus:outline-none"
          />
          <input
            type="text"
            placeholder="Role (e.g. Grandparent)"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="rounded-lg border border-gold/40 bg-white px-3 py-2 text-sm focus:border-maroon focus:outline-none"
          />
          <input
            type="text"
            placeholder="Food (e.g. Jain)"
            value={dietary}
            onChange={(e) => setDietary(e.target.value)}
            className="rounded-lg border border-gold/40 bg-white px-3 py-2 text-sm focus:border-maroon focus:outline-none"
          />

          <input
            type="text"
            placeholder="Special Note (e.g. Near Buffet)"
            value={specialNote}
            onChange={(e) => setSpecialNote(e.target.value)}
            className="rounded-lg border border-gold/40 bg-white px-3 py-2 text-sm focus:border-maroon focus:outline-none sm:col-span-2"
          />
          <select
            value={fixedTableId}
            onChange={(e) => setFixedTableId(e.target.value)}
            className="rounded-lg border border-gold/40 bg-white px-3 py-2 text-sm focus:border-maroon focus:outline-none sm:col-span-2"
          >
            <option value="">Any Table (Unpinned)</option>
            {tables.map((t) => (
              <option key={t.id} value={t.id}>
                Reserved: {t.name} ({t.id})
              </option>
            ))}
          </select>

          <div className="flex items-center justify-between gap-3 sm:col-span-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-charcoal">
              <input
                type="checkbox"
                checked={vip}
                onChange={(e) => setVip(e.target.checked)}
                className="h-4 w-4 rounded border-gold accent-maroon"
              />
              VIP
            </label>

            <button
              type="submit"
              disabled={guests.length >= MAX_ROSTER_GUESTS}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-maroon px-4 py-2 text-sm font-semibold text-ivory transition hover:bg-maroon-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Add Guest
            </button>
          </div>
        </form>
        </div>
      </ScrollReveal>

      {/* Searchable Guest Roster */}
      <ScrollReveal delayMs={160} variant="rise">
        <div className="relative rounded-2xl border border-gold/45 bg-ivory-card p-6 shadow-sm">
          <CardCorners />
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-charcoal/45" />
            <input
              type="text"
              placeholder="Search guests by name, ID, family, role, or special note..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-gold/40 bg-white py-2 pr-3 pl-9 text-sm focus:border-maroon focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["all", "bride", "groom", "both"] as const).map((filterVal) => (
              <button
                key={filterVal}
                type="button"
                onClick={() => setSideFilter(filterVal)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  sideFilter === filterVal
                    ? "bg-maroon text-ivory"
                    : "border border-gold/40 bg-ivory text-charcoal hover:bg-gold/10"
                }`}
              >
                {filterVal}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setVipOnly((prev) => !prev)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                vipOnly
                  ? "bg-gold text-maroon-dark"
                  : "border border-gold/40 bg-ivory text-charcoal hover:bg-gold/10"
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" />
              VIP Only
            </button>
            <button
              type="button"
              onClick={() => setEldersOnly((prev) => !prev)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                eldersOnly
                  ? "bg-amber-600 text-white"
                  : "border border-gold/40 bg-ivory text-charcoal hover:bg-gold/10"
              }`}
            >
              Grandparents / Elders
            </button>
          </div>
        </div>

        <div className="max-h-96 overflow-auto rounded-lg border border-gold/30">
          <table className="min-w-full divide-y divide-gold/25 text-left text-sm">
            <thead className="sticky top-0 bg-ivory text-xs font-semibold tracking-wider text-maroon uppercase">
              <tr>
                <th className="px-3 py-2.5">ID</th>
                <th className="px-3 py-2.5">Guest Name</th>
                <th className="px-3 py-2.5">Side</th>
                <th className="px-3 py-2.5">Family / Role</th>
                <th className="px-3 py-2.5">Tags &amp; Special Notes</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gold/15 bg-white">
              {filteredGuests.map((g) => (
                <tr key={g.id} className="hover:bg-ivory/60">
                  <td className="px-3 py-2 font-mono text-xs text-charcoal/70">{g.id}</td>
                  <td className="px-3 py-2 font-medium text-charcoal">{g.name}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                        g.side === "bride"
                          ? "bg-maroon/10 text-maroon"
                          : g.side === "groom"
                            ? "bg-amber-900/10 text-amber-900"
                            : "bg-gold/20 text-maroon-dark"
                      }`}
                    >
                      {g.side}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-xs text-charcoal/80">
                    <div>{g.group ?? "—"}</div>
                    {(g.relation || g.role) && (
                      <div className="mt-0.5 text-[11px] font-semibold text-maroon/80">
                        {g.relation || g.role}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      {g.vip && (
                        <span className="rounded-full bg-gold/25 px-2 py-0.5 text-[11px] font-bold text-maroon-dark">
                          VIP
                        </span>
                      )}
                      {g.dietary && (
                        <span className="rounded-full bg-emerald/10 px-2 py-0.5 text-[11px] font-medium text-emerald">
                          {g.dietary}
                        </span>
                      )}
                      {(g.notes || g.special_note) && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                          {g.notes || g.special_note}
                        </span>
                      )}
                      {g.fixed_table_id && (
                        <span className="rounded-full bg-charcoal/10 px-2 py-0.5 text-[11px] font-medium text-charcoal">
                          Pinned: {g.fixed_table_id}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => onRemoveGuest(g.id)}
                      aria-label={`Remove ${g.name}`}
                      className="cursor-pointer rounded p-1 text-charcoal/45 transition hover:bg-crimson/10 hover:text-crimson"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-charcoal/65">
          <span>
            Showing {filteredGuests.length} of {filteredGuests.length} matching guests
          </span>
          <button
            type="button"
            onClick={onNextStep}
            className="cursor-pointer rounded-lg bg-maroon px-4 py-2 text-sm font-semibold text-ivory transition hover:bg-maroon-dark"
          >
            Continue to Rules &rarr;
          </button>
        </div>
        </div>
      </ScrollReveal>
    </section>
  );
}
