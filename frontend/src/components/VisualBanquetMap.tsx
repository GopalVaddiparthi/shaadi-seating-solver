import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Crown,
  Eye,
  EyeOff,
  MapPin,
  Search,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";
import { VALID_ZONES, ZONE_LABELS, type Guest, type SolveResponse, type TableAssignment, type ZoneType } from "../types/solver";
import { ScrollReveal } from "./ScrollReveal";
import { CardCorners } from "./WeddingDecor";

interface VisualBanquetMapProps {
  solution: SolveResponse;
  onSwapOrMoveGuest: (
    sourceTableId: string,
    sourceGuestId: string,
    targetTableId: string,
    targetGuestId: string | null
  ) => void;
}

interface HoveredSeatInfo {
  guest: Guest;
  tableId: string;
  tableName: string;
  seatNumber: number;
}

interface SwapSource {
  tableId: string;
  tableName: string;
  guest: Guest;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getSeatStyle(side: Guest["side"]): string {
  if (side === "bride") return "bg-maroon text-ivory border-maroon-dark";
  if (side === "groom") return "bg-gold text-maroon-dark border-amber-700/60";
  return "bg-emerald text-ivory border-emerald-900/50";
}

export function VisualBanquetMap({ solution, onSwapOrMoveGuest }: VisualBanquetMapProps) {
  const [showEmptyTables, setShowEmptyTables] = useState(false);
  const [zoneFilter, setZoneFilter] = useState<"all" | ZoneType>("all");
  const [guestSearch, setGuestSearch] = useState("");
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [hoveredSeat, setHoveredSeat] = useState<HoveredSeatInfo | null>(null);
  const [swapSource, setSwapSource] = useState<SwapSource | null>(null);

  const assignments = solution?.assignments ?? [];

  const searchQuery = guestSearch.trim().toLowerCase();

  const matchingGuestIds = useMemo(() => {
    const ids = new Set<string>();
    if (!searchQuery) return ids;
    for (const t of assignments) {
      for (const g of t?.guests ?? []) {
        if (
          g.name.toLowerCase().includes(searchQuery) ||
          g.id.toLowerCase().includes(searchQuery) ||
          (g.group ?? "").toLowerCase().includes(searchQuery)
        ) {
          ids.add(g.id);
        }
      }
    }
    return ids;
  }, [assignments, searchQuery]);

  const matchingTableIds = useMemo(() => {
    const ids = new Set<string>();
    if (!searchQuery) return ids;
    for (const t of assignments) {
      if (
        t.table_id.toLowerCase().includes(searchQuery) ||
        t.table_name.toLowerCase().includes(searchQuery) ||
        (t?.guests ?? []).some((g) => matchingGuestIds.has(g.id))
      ) {
        ids.add(t.table_id);
      }
    }
    return ids;
  }, [assignments, matchingGuestIds, searchQuery]);

  const visibleTables = useMemo(() => {
    return assignments.filter(
      (t) =>
        showEmptyTables ||
        (t?.metrics?.occupancy ?? (t?.guests ?? []).length) > 0 ||
        matchingTableIds.has(t.table_id)
    );
  }, [assignments, showEmptyTables, matchingTableIds]);

  const hiddenEmptyCount = assignments.length - visibleTables.length;

  const zones = useMemo(() => {
    const grouped: Record<ZoneType, TableAssignment[]> = {
      mandap_front: [],
      bride_pavilion: [],
      groom_pavilion: [],
      buffet_zone: [],
      garden_lounge: [],
    };

    for (const t of visibleTables) {
      if (!t) continue;
      const key: ZoneType =
        t.zone && VALID_ZONES.includes(t.zone) ? t.zone : "buffet_zone";
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(t);
    }
    return grouped;
  }, [visibleTables]);

  const selectedTable = useMemo(
    () => assignments.find((t) => t.table_id === selectedTableId) ?? null,
    [selectedTableId, assignments]
  );

  const allSeatedGuests = useMemo(() => {
    const items: Array<{ tableId: string; tableName: string; guest: Guest }> = [];
    for (const t of assignments) {
      for (const g of t?.guests ?? []) {
        items.push({ tableId: t.table_id, tableName: t.table_name, guest: g });
      }
    }
    return items;
  }, [assignments]);

  const tablesWithFreeSeats = useMemo(
    () =>
      assignments.filter(
        (t) => (t?.metrics?.occupancy ?? (t?.guests ?? []).length) < (t?.capacity ?? 0)
      ),
    [assignments]
  );

  function handleSeatClick(table: TableAssignment, guest: Guest | null) {
    if (swapSource) {
      if (guest && swapSource.guest.id === guest.id) {
        setSwapSource(null);
        return;
      }
      onSwapOrMoveGuest(
        swapSource.tableId,
        swapSource.guest.id,
        table.table_id,
        guest ? guest.id : null
      );
      setSwapSource(null);
      setSelectedTableId(table.table_id);
      return;
    }

    setSelectedTableId(table.table_id);
  }

  function renderRadialTable(table: TableAssignment) {
    const tableGuests = table?.guests ?? [];
    const slotCount = Math.max(10, table.capacity);
    const occupancy = table?.metrics?.occupancy ?? tableGuests.length;
    const hasConflict = (table?.metrics?.hard_violations ?? 0) > 0;
    const isSelected = selectedTableId === table.table_id;
    const isHighlighted = matchingTableIds.has(table.table_id);
    const center = 100;
    const orbitRadius = 70;

    return (
      <div
        key={table.table_id}
        className={`relative flex flex-col items-center rounded-2xl border p-1.5 transition ${
          hasConflict
            ? "border-2 border-crimson bg-red-50/70 shadow-sm"
            : isHighlighted
              ? "border-2 border-gold bg-gold/15 shadow-md ring-2 ring-gold/60"
              : isSelected
                ? "border-2 border-maroon bg-ivory-card shadow-md"
                : "border-gold/35 bg-ivory-card/90 hover:border-gold"
        }`}
      >
        <div className="relative h-[200px] w-[200px]">
          {/* Center Circular Banquet Table */}
          <button
            type="button"
            onClick={() => setSelectedTableId(table.table_id)}
            className={`absolute top-1/2 left-1/2 flex h-[90px] w-[90px] -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-center rounded-full border-2 px-1 text-center shadow-inner transition ${
              hasConflict
                ? "border-crimson bg-red-100/80 text-crimson"
                : "border-gold bg-ivory text-maroon hover:bg-gold/10"
            }`}
          >
            <span className="font-mono text-[10px] font-bold tracking-wider uppercase">
              {table.table_id}
            </span>
            <span className="line-clamp-1 max-w-[74px] font-display text-[10px] font-bold leading-tight">
              {table.table_name}
            </span>
            <span className="mt-0.5 text-[10px] font-bold text-charcoal/80">
              {occupancy}/{table.capacity}
            </span>
            <span className="text-[9px] font-semibold text-gold">
              Aff {table.affinity_score ?? 0}
            </span>
          </button>

          {/* Radial Seat Nodes */}
          {Array.from({ length: slotCount }).map((_, idx) => {
            const guest = tableGuests[idx] ?? null;
            const angle = (idx / slotCount) * 2 * Math.PI - Math.PI / 2;
            const left = center + orbitRadius * Math.cos(angle) - 15;
            const top = center + orbitRadius * Math.sin(angle) - 15;
            const isSwapOrigin = guest !== null && swapSource?.guest.id === guest.id;
            const isMatchedGuest = guest !== null && matchingGuestIds.has(guest.id);

            if (!guest) {
              return (
                <button
                  key={`${table.table_id}_empty_${idx}`}
                  type="button"
                  onClick={() => handleSeatClick(table, null)}
                  title={
                    swapSource
                      ? `Move ${swapSource.guest.name} to empty seat at ${table.table_id}`
                      : `Empty seat #${idx + 1}`
                  }
                  style={{ left: `${left}px`, top: `${top}px` }}
                  className={`absolute flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-full border-2 border-dashed text-[9px] font-semibold transition ${
                    swapSource
                      ? "border-emerald bg-emerald/15 text-emerald hover:scale-110"
                      : "border-gold/50 bg-ivory/70 text-charcoal/35 hover:border-gold"
                  }`}
                >
                  {idx + 1}
                </button>
              );
            }

            return (
              <button
                key={guest.id}
                type="button"
                onClick={() => handleSeatClick(table, guest)}
                onMouseEnter={() =>
                  setHoveredSeat({
                    guest,
                    tableId: table.table_id,
                    tableName: table.table_name,
                    seatNumber: idx + 1,
                  })
                }
                onMouseLeave={() => setHoveredSeat(null)}
                style={{ left: `${left}px`, top: `${top}px` }}
                className={`absolute flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-full border text-[10px] font-bold shadow-sm transition hover:scale-110 ${getSeatStyle(
                  guest.side
                )} ${
                  guest.vip ? "ring-2 ring-gold-light ring-offset-1 ring-offset-ivory" : ""
                } ${isMatchedGuest ? "animate-bounce ring-2 ring-emerald ring-offset-2" : ""} ${
                  isSwapOrigin ? "animate-pulse ring-2 ring-crimson ring-offset-2" : ""
                }`}
              >
                {getInitials(guest.name)}
                {guest.vip && (
                  <Crown className="absolute -top-1.5 -right-1.5 h-3.5 w-3.5 rounded-full bg-maroon-dark p-0.5 text-gold-light shadow" />
                )}
              </button>
            );
          })}
        </div>

        {hasConflict && (
          <div className="mt-1 flex items-center gap-1 rounded-full bg-crimson/15 px-2 py-0.5 text-[10px] font-bold text-crimson">
            <AlertTriangle className="h-3 w-3" />
            {table.metrics.hard_violations} Conflict
          </div>
        )}
      </div>
    );
  }

  function showZone(z: ZoneType): boolean {
    return zoneFilter === "all" || zoneFilter === z;
  }

  return (
    <div className="space-y-4">
      {/* Top Search, Zone Filter Bar, and Legend */}
      <div className="space-y-3 rounded-xl border border-gold/40 bg-ivory-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-charcoal/45" />
            <input
              type="text"
              value={guestSearch}
              onChange={(e) => setGuestSearch(e.target.value)}
              placeholder="Find Guest / Highlight Table (name, G001–G400, T01–T40)..."
              className="w-full rounded-lg border border-gold/40 bg-white py-2 pr-8 pl-9 text-xs focus:border-maroon focus:outline-none"
            />
            {guestSearch && (
              <button
                type="button"
                onClick={() => setGuestSearch("")}
                aria-label="Clear search"
                className="absolute top-2 right-2 cursor-pointer text-charcoal/45 hover:text-maroon"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-charcoal">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-maroon" /> Bride
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-gold" /> Groom
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-emerald" /> Both
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Crown className="h-3.5 w-3.5 text-gold" /> VIP
            </span>
            <button
              type="button"
              onClick={() => setShowEmptyTables((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gold/50 bg-ivory px-3 py-1.5 text-xs font-semibold text-maroon transition hover:bg-gold/10"
            >
              {showEmptyTables ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showEmptyTables
                ? "Hide Empty"
                : `Show Empty (${hiddenEmptyCount})`}
            </button>
          </div>
        </div>

        {/* Zone Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 border-t border-gold/25 pt-3">
          <button
            type="button"
            onClick={() => setZoneFilter("all")}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              zoneFilter === "all"
                ? "bg-maroon text-ivory"
                : "border border-gold/40 bg-ivory text-maroon hover:bg-gold/15"
            }`}
          >
            All {assignments.length} Tables
          </button>
          {VALID_ZONES.map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZoneFilter(z)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                zoneFilter === z
                  ? "bg-maroon text-ivory"
                  : "border border-gold/40 bg-ivory text-charcoal hover:bg-gold/15"
              }`}
            >
              {ZONE_LABELS[z].label} ({zones[z].length})
            </button>
          ))}
        </div>
      </div>

      {swapSource && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-maroon bg-maroon/10 px-4 py-2.5 text-xs font-semibold text-maroon">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4" />
            <span>
              Swapping <strong>{swapSource.guest.name}</strong> ({swapSource.tableId}) — click any
              occupied seat to swap or any dashed empty seat to move.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSwapSource(null)}
            className="cursor-pointer rounded-md bg-maroon px-2.5 py-1 text-ivory hover:bg-maroon-dark"
          >
            Cancel Swap
          </button>
        </div>
      )}

      {/* Floating Fixed Tooltip (Zero Layout Shift / Zero Flicker) */}
      <div
        className={`pointer-events-none fixed bottom-5 left-1/2 z-50 w-[min(92vw,720px)] -translate-x-1/2 rounded-xl border border-gold bg-maroon-dark/95 px-4 py-2.5 text-xs text-ivory shadow-xl backdrop-blur-sm transition-opacity duration-150 ${
          hoveredSeat ? "opacity-100" : "opacity-0"
        }`}
      >
        {hoveredSeat && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-sm font-bold text-gold-light">
                {hoveredSeat.guest.name}
              </span>
              <span className="rounded-full bg-ivory/15 px-2 py-0.5 capitalize">
                {hoveredSeat.guest.side}
              </span>
              {(hoveredSeat.guest.relation || hoveredSeat.guest.role) && (
                <span className="rounded-full bg-gold/25 px-2 py-0.5 font-semibold text-gold-light">
                  {hoveredSeat.guest.relation || hoveredSeat.guest.role}
                </span>
              )}
              {hoveredSeat.guest.group && (
                <span className="rounded-full bg-gold/20 px-2 py-0.5 text-gold-light">
                  {hoveredSeat.guest.group}
                </span>
              )}
              {(hoveredSeat.guest.notes || hoveredSeat.guest.special_note) && (
                <span className="rounded-full bg-amber-500/30 px-2 py-0.5 font-semibold text-amber-200">
                  {hoveredSeat.guest.notes || hoveredSeat.guest.special_note}
                </span>
              )}
              {hoveredSeat.guest.dietary && (
                <span className="rounded-full bg-emerald/30 px-2 py-0.5">
                  {hoveredSeat.guest.dietary}
                </span>
              )}
              {hoveredSeat.guest.fixed_table_id && (
                <span className="rounded-full bg-ivory/20 px-2 py-0.5">
                  Pinned: {hoveredSeat.guest.fixed_table_id}
                </span>
              )}
            </div>
            <span className="font-mono text-[11px] text-ivory/75">
              {hoveredSeat.tableName} ({hoveredSeat.tableId}) &bull; Seat #{hoveredSeat.seatNumber}
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Bird's-Eye Royal Marriage Mandap & 400-Guest Banquet Hall Canvas */}
        <div
          className={`rounded-2xl border-2 border-gold bg-ivory p-5 shadow-inner ${
            selectedTable ? "lg:col-span-8" : "lg:col-span-12"
          }`}
        >
          {/* Full Illustrated Indian Wedding Mandap Stage Canopy (Title Only) */}
          <ScrollReveal delayMs={0} variant="curtain">
            <div className="relative mx-auto mb-8 max-w-2xl overflow-hidden rounded-2xl border-2 border-gold-light bg-gradient-to-b from-maroon-dark via-maroon to-maroon-dark px-8 py-7 text-center text-ivory shadow-xl">
              {/* Left & Right Carved Gold Pillars */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-7 border-r border-gold/60 bg-gradient-to-r from-amber-700 via-gold to-amber-600 opacity-90"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-7 border-l border-gold/60 bg-gradient-to-l from-amber-700 via-gold to-amber-600 opacity-90"
              />

              {/* Maroon Velvet Draped Curtains + Gold Tassels & Hanging Marigold Garlands */}
              <svg
                aria-hidden="true"
                viewBox="0 0 640 54"
                className="pointer-events-none absolute inset-x-0 top-0 h-12 w-full"
                preserveAspectRatio="none"
                fill="none"
              >
                {/* Pulled-back Velvet Drapes */}
                <path d="M28 0 Q120 44 28 52 Z" fill="#4A0E1C" opacity="0.88" />
                <path d="M612 0 Q520 44 612 52 Z" fill="#4A0E1C" opacity="0.88" />
                {/* Sweeping Marigold Garlands */}
                <path
                  d="M28 6 Q160 40 320 12 Q480 40 612 6"
                  stroke="#E8C067"
                  strokeWidth="2.6"
                  fill="none"
                />
                {[80, 140, 200, 260, 320, 380, 440, 500, 560].map((cx, idx) => (
                  <g key={cx}>
                    <circle
                      cx={cx}
                      cy={idx === 4 ? 14 : idx % 2 === 0 ? 22 : 17}
                      r="6"
                      fill={idx % 2 === 0 ? "#F59E0B" : "#EA580C"}
                    />
                    <circle
                      cx={cx}
                      cy={idx === 4 ? 14 : idx % 2 === 0 ? 22 : 17}
                      r="2.6"
                      fill="#FDE68A"
                    />
                  </g>
                ))}
                {/* Gold Curtain Tie-Back Tassels */}
                <circle cx="48" cy="36" r="4" fill="#D4A03E" />
                <circle cx="592" cy="36" r="4" fill="#D4A03E" />
              </svg>

              <h3 className="relative z-10 mt-3 font-display text-2xl font-bold tracking-wider text-ivory drop-shadow-xs sm:text-3xl">
                SACRED MARRIAGE MANDAP &amp; WEDDING STAGE
              </h3>
            </div>
          </ScrollReveal>

          <div className="space-y-8">
            {/* Row 1: Mandap Front (T01-T08) */}
            {showZone("mandap_front") && zones.mandap_front.length > 0 && (
              <ScrollReveal delayMs={80} variant="bloom">
                <div className="relative rounded-2xl border border-gold/45 bg-gradient-to-br from-ivory-card to-gold/10 p-5 shadow-xs">
                  <CardCorners />
                  <div className="mb-3 flex items-center justify-between border-b border-gold/35 pb-1.5">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-gold" />
                      <h4 className="font-display text-base font-bold text-maroon">
                        Mandap Front (T01–T08)
                      </h4>
                    </div>
                    <span className="text-xs font-semibold text-maroon/75">
                      {zones.mandap_front.length} tables
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-center gap-4">
                    {zones.mandap_front.map(renderRadialTable)}
                  </div>
                </div>
              </ScrollReveal>
            )}

            {/* Row 2: Middle Wings (Bride Pavilion | Buffet Zone | Groom Pavilion) */}
            {(showZone("bride_pavilion") ||
              showZone("buffet_zone") ||
              showZone("groom_pavilion")) &&
              (zones.bride_pavilion.length > 0 ||
                zones.buffet_zone.length > 0 ||
                zones.groom_pavilion.length > 0) && (
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                  {showZone("bride_pavilion") && (
                    <ScrollReveal delayMs={140} variant="bloom">
                      <div className="relative h-full rounded-2xl border border-maroon/25 bg-gradient-to-br from-ivory-card to-blush/35 p-4 shadow-xs">
                        <CardCorners />
                        <div className="mb-3 flex items-center justify-between border-b border-maroon/20 pb-1.5">
                          <h4 className="font-display text-base font-bold text-maroon">
                            Bride Pavilion (T09–T16)
                          </h4>
                          <span className="text-xs font-semibold text-maroon/70">
                            {zones.bride_pavilion.length}
                          </span>
                        </div>
                        <div className="flex flex-wrap justify-center gap-3">
                          {zones.bride_pavilion.map(renderRadialTable)}
                        </div>
                      </div>
                    </ScrollReveal>
                  )}

                  {showZone("buffet_zone") && (
                    <ScrollReveal delayMs={220} variant="bloom">
                      <div className="relative h-full space-y-3 rounded-2xl border-2 border-amber-500/45 bg-gradient-to-br from-ivory-card to-amber-50/70 p-4 shadow-xs">
                        <CardCorners />
                        {/* Architectural Royal Buffet & Dining Pavilion Banner right above Buffet Zone */}
                        <div className="gold-shimmer-card rounded-xl border-2 border-gold bg-gradient-to-r from-maroon-dark via-maroon to-maroon-dark px-4 py-3 text-center text-ivory shadow-md">
                          <div className="flex items-center justify-center gap-1.5 text-[10px] font-semibold tracking-[0.15em] text-gold-light uppercase">
                            <Utensils className="h-3.5 w-3.5" />
                            Wheelchair &amp; Elder Accessible
                          </div>
                          <div className="font-display text-sm font-bold tracking-wide text-ivory">
                            ROYAL BUFFET &amp; DINING PAVILION
                          </div>
                        </div>

                        <div className="flex items-center justify-between border-b border-amber-500/30 pb-1.5">
                          <h4 className="font-display text-base font-bold text-maroon">
                            Buffet Zone (T25–T32)
                          </h4>
                          <span className="text-xs font-semibold text-maroon/70">
                            {zones.buffet_zone.length}
                          </span>
                        </div>
                        <div className="flex flex-wrap justify-center gap-3">
                          {zones.buffet_zone.map(renderRadialTable)}
                        </div>
                      </div>
                    </ScrollReveal>
                  )}

                  {showZone("groom_pavilion") && (
                    <ScrollReveal delayMs={300} variant="bloom">
                      <div className="relative h-full rounded-2xl border border-gold/50 bg-gradient-to-br from-ivory-card to-gold/15 p-4 shadow-xs">
                        <CardCorners />
                        <div className="mb-3 flex items-center justify-between border-b border-gold/35 pb-1.5">
                          <h4 className="font-display text-base font-bold text-maroon">
                            Groom Pavilion (T17–T24)
                          </h4>
                          <span className="text-xs font-semibold text-maroon/70">
                            {zones.groom_pavilion.length}
                          </span>
                        </div>
                        <div className="flex flex-wrap justify-center gap-3">
                          {zones.groom_pavilion.map(renderRadialTable)}
                        </div>
                      </div>
                    </ScrollReveal>
                  )}
                </div>
              )}

            {/* Row 3: Garden Lounge (T33-T40) */}
            {showZone("garden_lounge") && zones.garden_lounge.length > 0 && (
              <ScrollReveal delayMs={360} variant="bloom">
                <div className="relative rounded-2xl border border-emerald/25 bg-gradient-to-br from-ivory-card to-emerald/5 p-5 shadow-xs">
                  <CardCorners />
                  <div className="mb-3 flex items-center justify-between border-b border-emerald/25 pb-1.5">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-emerald" />
                      <h4 className="font-display text-base font-bold text-maroon">
                        Garden Lounge (T33–T40)
                      </h4>
                    </div>
                    <span className="text-xs font-semibold text-maroon/75">
                      {zones.garden_lounge.length} tables
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-center gap-4">
                    {zones.garden_lounge.map(renderRadialTable)}
                  </div>
                </div>
              </ScrollReveal>
            )}
          </div>
        </div>

        {/* Side Detail & Interactive Swap Drawer */}
        {selectedTable && (
          <aside className="rounded-2xl border-2 border-gold bg-ivory-card p-5 shadow-md lg:col-span-4">
            <div className="flex items-start justify-between gap-2 border-b border-gold/30 pb-3">
              <div>
                <div className="font-mono text-xs font-bold text-gold">
                  {selectedTable.table_id} &bull; {selectedTable.zone}
                </div>
                <h3 className="font-display text-lg font-bold text-maroon">
                  {selectedTable.table_name}
                </h3>
                <p className="text-xs text-charcoal/65">
                  {selectedTable?.metrics?.occupancy ?? (selectedTable?.guests ?? []).length}/
                  {selectedTable.capacity} seated &bull; Affinity{" "}
                  {selectedTable.affinity_score ?? 0}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTableId(null)}
                aria-label="Close table drawer"
                className="cursor-pointer rounded-lg p-1 text-charcoal/55 hover:bg-maroon/10 hover:text-maroon"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {(selectedTable?.violations ?? []).length > 0 && (
              <div className="mt-3 space-y-1 rounded-lg border border-crimson/40 bg-crimson/10 p-2.5 text-xs font-medium text-crimson">
                {(selectedTable?.violations ?? []).map((v, idx) => (
                  <div key={`${v.rule_id ?? v.type}_${idx}`}>{v.message}</div>
                ))}
              </div>
            )}

            <div className="mt-4 space-y-2">
              <div className="text-xs font-semibold tracking-wider text-charcoal/60 uppercase">
                All {selectedTable.capacity} Seats
              </div>

              {Array.from({ length: selectedTable.capacity }).map((_, idx) => {
                const guest = (selectedTable?.guests ?? [])[idx] ?? null;

                if (!guest) {
                  return (
                    <div
                      key={`drawer_empty_${idx}`}
                      className="flex items-center justify-between rounded-lg border border-dashed border-gold/45 bg-ivory/60 px-3 py-2 text-xs text-charcoal/50"
                    >
                      <span>Seat #{idx + 1} — Available</span>
                      {swapSource && (
                        <button
                          type="button"
                          onClick={() => {
                            onSwapOrMoveGuest(
                              swapSource.tableId,
                              swapSource.guest.id,
                              selectedTable.table_id,
                              null
                            );
                            setSwapSource(null);
                          }}
                          className="cursor-pointer rounded bg-emerald px-2 py-1 text-[11px] font-semibold text-ivory hover:brightness-110"
                        >
                          Move Here
                        </button>
                      )}
                    </div>
                  );
                }

                const isSelectedForSwap = swapSource?.guest.id === guest.id;

                return (
                  <div
                    key={guest.id}
                    className={`rounded-lg border px-3 py-2 text-xs transition ${
                      isSelectedForSwap
                        ? "border-maroon bg-maroon/10"
                        : "border-gold/30 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-semibold text-charcoal">
                          <span
                            className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${
                              guest.side === "bride"
                                ? "bg-maroon"
                                : guest.side === "groom"
                                  ? "bg-gold"
                                  : "bg-emerald"
                            }`}
                          />
                          <span className="truncate">{guest.name}</span>
                          {guest.vip && <Crown className="h-3.5 w-3.5 shrink-0 text-gold" />}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-charcoal/60">
                          <span>{guest.group ?? "No group"}</span>
                          {(guest.relation || guest.role) && (
                            <span className="rounded bg-maroon/10 px-1.5 py-0.2 font-semibold text-maroon">
                              {guest.relation || guest.role}
                            </span>
                          )}
                          {(guest.notes || guest.special_note) && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.2 font-semibold text-amber-900">
                              <Utensils className="h-2.5 w-2.5" />
                              {guest.notes || guest.special_note}
                            </span>
                          )}
                          {guest.dietary && <span>&bull; {guest.dietary}</span>}
                          {guest.fixed_table_id && (
                            <span>&bull; Pinned ({guest.fixed_table_id})</span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (swapSource && swapSource.guest.id !== guest.id) {
                            onSwapOrMoveGuest(
                              swapSource.tableId,
                              swapSource.guest.id,
                              selectedTable.table_id,
                              guest.id
                            );
                            setSwapSource(null);
                          } else {
                            setSwapSource(
                              isSelectedForSwap
                                ? null
                                : {
                                    tableId: selectedTable.table_id,
                                    tableName: selectedTable.table_name,
                                    guest,
                                  }
                            );
                          }
                        }}
                        className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                          isSelectedForSwap
                            ? "bg-maroon text-ivory"
                            : swapSource
                              ? "bg-emerald text-ivory hover:brightness-110"
                              : "border border-gold/50 bg-ivory text-maroon hover:bg-gold/15"
                        }`}
                      >
                        <ArrowLeftRight className="h-3 w-3" />
                        {isSelectedForSwap ? "Cancel" : swapSource ? "Swap Here" : "Swap"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Cross-Table Swap Picker */}
            {swapSource && swapSource.tableId === selectedTable.table_id && (
              <div className="mt-4 space-y-2 rounded-xl border border-gold/40 bg-ivory p-3">
                <div className="text-[11px] font-semibold text-maroon">
                  Quick Swap/Move <strong>{swapSource.guest.name}</strong> with another table:
                </div>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) return;
                    const [targetTableId, targetGuestId] = val.split("::");
                    onSwapOrMoveGuest(
                      swapSource.tableId,
                      swapSource.guest.id,
                      targetTableId,
                      targetGuestId === "__EMPTY__" ? null : targetGuestId
                    );
                    setSwapSource(null);
                    setSelectedTableId(targetTableId);
                    e.target.value = "";
                  }}
                  className="w-full rounded-lg border border-gold/40 bg-white px-2.5 py-1.5 text-xs focus:border-maroon focus:outline-none"
                >
                  <option value="">Select target guest or empty seat...</option>
                  {tablesWithFreeSeats
                    .filter((t) => t.table_id !== selectedTable.table_id)
                    .map((t) => (
                      <option key={`empty_${t.table_id}`} value={`${t.table_id}::__EMPTY__`}>
                        [Empty Seat] {t.table_name} ({t.metrics.occupancy}/{t.capacity})
                      </option>
                    ))}
                  {allSeatedGuests
                    .filter((item) => item.guest.id !== swapSource.guest.id)
                    .map((item) => (
                      <option
                        key={`swap_${item.guest.id}`}
                        value={`${item.tableId}::${item.guest.id}`}
                      >
                        {item.guest.name} ({item.tableId})
                      </option>
                    ))}
                </select>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
