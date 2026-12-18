import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Info,
  LayoutGrid,
  Loader2,
  Map as MapIcon,
  Sparkles,
  Users,
} from "lucide-react";
import {
  VALID_ZONES,
  ZONE_LABELS,
  type SolveResponse,
  type TableAssignment,
  type ZoneType,
} from "../types/solver";
import { VisualBanquetMap } from "./VisualBanquetMap";
import { ScrollReveal } from "./ScrollReveal";
import { CardCorners } from "./WeddingDecor";

type FloorPlanView = "map" | "cards";

interface FloorPlanStepProps {
  guestCount: number;
  solving: boolean;
  error: string | null;
  solution: SolveResponse | null;
  onOptimize: () => void;
  onLastMinuteRsvp?: () => void;
  onSwapOrMoveGuest: (
    sourceTableId: string,
    sourceGuestId: string,
    targetTableId: string,
    targetGuestId: string | null
  ) => void;
  onPrevStep: () => void;
}

export function FloorPlanStep({
  guestCount,
  solving,
  error,
  solution,
  onOptimize,
  onLastMinuteRsvp,
  onSwapOrMoveGuest,
  onPrevStep,
}: FloorPlanStepProps) {
  const [viewMode, setViewMode] = useState<FloorPlanView>("map");
  const groupedByZone = useMemo(() => {
    const groups: Record<string, TableAssignment[]> = {
      mandap_front: [],
      bride_pavilion: [],
      groom_pavilion: [],
      buffet_zone: [],
      garden_lounge: [],
    };
    const assignments = solution?.assignments ?? [];
    for (const assignment of assignments) {
      if (!assignment) continue;
      const zoneKey: ZoneType =
        assignment.zone && VALID_ZONES.includes(assignment.zone)
          ? assignment.zone
          : "buffet_zone";
      if (!groups[zoneKey]) {
        groups[zoneKey] = [];
      }
      groups[zoneKey].push(assignment);
    }
    return groups;
  }, [solution]);

  return (
    <section className="space-y-6">
      {/* Optimizer Action Bar */}
      <ScrollReveal delayMs={0} variant="curtain">
        <div className="gold-shimmer-card relative flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-gold/55 bg-ivory-card p-5 shadow-sm">
          <CardCorners />
          <h2 className="font-display text-2xl font-bold text-maroon">Banquet Floor Plan</h2>

          <div className="flex flex-wrap items-center gap-2.5">
            {solution && onLastMinuteRsvp && (
              <button
                type="button"
                onClick={onLastMinuteRsvp}
                disabled={solving}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-gold bg-ivory px-4 py-3 text-sm font-bold text-maroon shadow-sm transition hover:bg-gold/15 disabled:opacity-60"
              >
                <Users className="h-4 w-4" />
                + Last-Minute Family RSVP
              </button>
            )}
          <button
            type="button"
            onClick={onOptimize}
            disabled={solving || guestCount === 0}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-gold-light bg-gradient-to-r from-maroon-dark via-maroon to-maroon-dark px-6 py-3 text-sm font-bold text-gold-light shadow-md transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
          >
            {solving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Optimizing...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Optimize
              </>
            )}
          </button>
          </div>
        </div>
      </ScrollReveal>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-crimson/40 bg-crimson/10 px-4 py-3 text-sm font-medium text-crimson">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {solution && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-gold/45 bg-ivory-card p-3 shadow-sm">
              <div className="text-[11px] font-semibold uppercase text-charcoal/60">Hard Violations</div>
              <div className={`mt-0.5 text-lg font-bold ${solution.hard_violations === 0 ? "text-emerald" : "text-crimson"}`}>
                {solution.hard_violations} ({solution.status})
              </div>
            </div>
            <div className="rounded-xl border border-gold/45 bg-ivory-card p-3 shadow-sm">
              <div className="text-[11px] font-semibold uppercase text-charcoal/60">Warm Tables Met</div>
              <div className="mt-0.5 text-lg font-bold text-maroon">
                {solution.warm_requests_met ?? 0} / {solution.warm_requests_total ?? 0}
              </div>
            </div>
            <div className="rounded-xl border border-gold/45 bg-ivory-card p-3 shadow-sm">
              <div className="text-[11px] font-semibold uppercase text-charcoal/60">Guests Shifted</div>
              <div className="mt-0.5 text-lg font-bold text-maroon">
                {solution.guests_shifted ?? 0}
              </div>
            </div>
            <div className="rounded-xl border border-gold/45 bg-ivory-card p-3 shadow-sm">
              <div className="text-[11px] font-semibold uppercase text-charcoal/60">Solve Latency</div>
              <div className="mt-0.5 text-lg font-bold text-charcoal">
                {(solution.solve_time_ms ?? 0).toFixed(1)} ms
              </div>
            </div>
          </div>
          {/* Pre-Solve Conflict Diagnostics */}
          {(solution.conflict_explanations ?? []).length > 0 && (
            <div className="space-y-1.5 rounded-xl border-2 border-crimson/45 bg-crimson/10 p-4 text-xs text-crimson">
              <div className="flex items-center gap-1.5 font-display text-sm font-bold">
                <AlertTriangle className="h-4 w-4" />
                Impossible / Contradictory Rule Diagnostics
              </div>
              <ul className="list-disc space-y-1 pl-5 font-medium">
                {(solution.conflict_explanations ?? []).map((msg, idx) => (
                  <li key={`diag_${idx}`}>{msg}</li>
                ))}
              </ul>
            </div>
          )}

          {/* View Switcher Bar + Right-Side Hover Metrics Popover */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-gold/45 bg-ivory-card p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setViewMode("map")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  viewMode === "map"
                    ? "bg-maroon text-ivory shadow-sm"
                    : "text-charcoal hover:bg-gold/10"
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                Visual Seating Map
              </button>
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  viewMode === "cards"
                    ? "bg-maroon text-ivory shadow-sm"
                    : "text-charcoal hover:bg-gold/10"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Table Cards
              </button>
            </div>

            <div className="group relative">
              <button
                type="button"
                aria-label="Solver metrics summary"
                className={`inline-flex h-9 w-9 cursor-default items-center justify-center rounded-xl border bg-ivory-card shadow-sm transition ${
                  solution.status === "optimal"
                    ? "border-emerald/40 text-emerald"
                    : "border-gold/60 text-maroon"
                }`}
              >
                <Info className="h-4 w-4" />
              </button>

              <div className="pointer-events-none absolute top-full right-0 z-50 mt-2 w-60 rounded-xl border border-gold bg-ivory-card p-3.5 text-xs opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-charcoal/70">Status:</span>
                    <span
                      className={`font-bold uppercase ${
                        solution.status === "optimal"
                          ? "text-emerald"
                          : solution.status === "feasible"
                            ? "text-gold"
                            : "text-crimson"
                      }`}
                    >
                      {solution.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-charcoal/70">Hard Violations:</span>
                    <span
                      className={`font-bold ${
                        solution.hard_violations === 0 ? "text-emerald" : "text-crimson"
                      }`}
                    >
                      {solution.hard_violations}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-charcoal/70">Affinity Score:</span>
                    <span className="font-bold text-maroon">
                      {(solution.affinity_score ?? 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-charcoal/70">Solve Time:</span>
                    <span className="font-bold text-charcoal">
                      {(solution.solve_time_ms ?? 0).toFixed(1)} ms
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {viewMode === "map" ? (
            <VisualBanquetMap solution={solution} onSwapOrMoveGuest={onSwapOrMoveGuest} />
          ) : (
          /* Hall Zones */
          <div className="space-y-8">
            {VALID_ZONES.map((zone) => {
              const zoneTables = groupedByZone[zone] ?? [];
              if (zoneTables.length === 0) return null;
              const info = ZONE_LABELS[zone];

              return (
                <div key={zone} className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between border-b border-gold/35 pb-2">
                    <div>
                      <h3 className="font-display text-lg font-bold text-maroon">{info.label}</h3>
                      <p className="text-xs text-charcoal/65">{info.subtitle}</p>
                    </div>
                    <span className="text-xs font-semibold text-maroon">
                      {zoneTables.length} tables
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {zoneTables.map((table) => {
                      const tableGuests = table?.guests ?? [];
                      const tableViolations = table?.violations ?? [];
                      const occupancy = table?.metrics?.occupancy ?? tableGuests.length;
                      const hardViolations = table?.metrics?.hard_violations ?? 0;
                      const hasConflict = hardViolations > 0;
                      const brideCount = table?.metrics?.sides?.bride ?? 0;
                      const groomCount = table?.metrics?.sides?.groom ?? 0;
                      const bothCount = table?.metrics?.sides?.both ?? 0;
                      const totalSeated = Math.max(1, occupancy);
                      const utilizationPct = table?.metrics?.utilization_pct ?? 0;

                      return (
                        <div
                          key={table.table_id}
                          className={`rounded-xl border p-4 shadow-sm transition ${
                            hasConflict
                              ? "border-2 border-crimson bg-red-50/40"
                              : "border-gold/40 bg-ivory-card"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-display text-base font-bold text-maroon">
                                {table.table_name}
                              </h4>
                              <div className="text-[11px] font-medium text-charcoal/60">
                                {table.table_id} &bull; Affinity {table.affinity_score ?? 0}
                              </div>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                hasConflict
                                  ? "bg-crimson/15 text-crimson"
                                  : "bg-emerald/10 text-emerald"
                              }`}
                            >
                              <Users className="h-3 w-3" />
                              {occupancy}/{table.capacity}
                            </span>
                          </div>

                          {/* Seat Fill Bar */}
                          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-gold/20">
                            <div
                              className="h-full bg-gold transition-all"
                              style={{ width: `${Math.min(100, utilizationPct)}%` }}
                            />
                          </div>

                          {/* Bride vs Groom Balance Bar */}
                          <div className="mt-2.5">
                            <div className="mb-1 flex justify-between text-[11px] font-medium text-charcoal/70">
                              <span>Bride: {brideCount}</span>
                              {bothCount > 0 && <span>Both: {bothCount}</span>}
                              <span>Groom: {groomCount}</span>
                            </div>
                            <div className="flex h-2 w-full overflow-hidden rounded-full bg-charcoal/10">
                              <div
                                className="bg-maroon"
                                style={{ width: `${(brideCount / totalSeated) * 100}%` }}
                              />
                              <div
                                className="bg-gold"
                                style={{ width: `${(bothCount / totalSeated) * 100}%` }}
                              />
                              <div
                                className="bg-charcoal/75"
                                style={{ width: `${(groomCount / totalSeated) * 100}%` }}
                              />
                            </div>
                          </div>

                          {/* Guest List */}
                          <ul className="mt-3 max-h-44 space-y-1 overflow-auto pr-1 text-xs">
                            {tableGuests.map((g) => (
                              <li
                                key={g.id}
                                className="flex items-center justify-between gap-2 border-b border-gold/15 py-1 last:border-0"
                              >
                                <span className="truncate font-medium text-charcoal">
                                  {g.name}
                                  {g.vip && (
                                    <span className="ml-1.5 rounded bg-gold/25 px-1.5 py-0.2 text-[10px] font-bold text-maroon-dark">
                                      VIP
                                    </span>
                                  )}
                                </span>
                                <span className="shrink-0 text-[11px] text-charcoal/55">
                                  {g.group ?? g.side}
                                </span>
                              </li>
                            ))}
                          </ul>

                          {/* Violations */}
                          {tableViolations.length > 0 && (
                            <div className="mt-3 space-y-1 rounded-lg border border-crimson/35 bg-crimson/10 p-2 text-[11px] font-medium text-crimson">
                              {tableViolations.map((v, idx) => (
                                <div key={`${v.rule_id ?? v.type}_${idx}`}>{v.message}</div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </>
      )}

      {!solution && !solving && (
        <div className="rounded-xl border border-dashed border-gold/50 bg-ivory-card p-10 text-center">
          <Sparkles className="mx-auto h-8 w-8 text-gold" />
          <h3 className="mt-2 font-display text-lg font-bold text-maroon">
            Ready to Optimize Your Banquet Floor Plan
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-charcoal/65">
            Click <strong>Optimize</strong> above to run Simulated Annealing and visualize tables
            grouped by Hall Zone.
          </p>
        </div>
      )}

      <div className="flex items-center justify-start">
        <button
          type="button"
          onClick={onPrevStep}
          className="cursor-pointer rounded-lg border border-gold/50 bg-ivory-card px-4 py-2 text-sm font-semibold text-maroon transition hover:bg-gold/10"
        >
          &larr; Back to Rules
        </button>
      </div>
    </section>
  );
}
