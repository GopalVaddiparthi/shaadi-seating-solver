import { useCallback, useEffect, useState } from "react";
import { solveSeatingApi } from "./api/solverClient";
import { FloorPlanStep } from "./components/FloorPlanStep";
import { GuestsStep } from "./components/GuestsStep";
import { Header } from "./components/Header";
import { RulesStep } from "./components/RulesStep";
import { StepperNav, type StepId } from "./components/StepperNav";
import { IntroSplash } from "./components/IntroSplash";
import { PageReveal } from "./components/ScrollReveal";
import { WeddingSideStages } from "./components/WeddingDecor";
import { buildDefaultTables } from "./data/royalPreset";
import { applyGuestSwapOrMove } from "./utils/floorPlanUtils";
import { buildSmartZoneRules } from "./utils/semanticInsights";
import type {
  ConstraintRule,
  Guest,
  SolveRequest,
  SolveResponse,
  Table,
} from "./types/solver";

function getDefaultApiUrl(): string {
  const envUrl = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim();
  }
  if (typeof window !== "undefined") {
    const { hostname, origin } = window.location;
    if (hostname === "127.0.0.1" || hostname === "localhost") {
      return origin;
    }
    if (hostname.endsWith("amplifyapp.com")) {
      return "https://gihs3k5uilrvyay7fw2oaznlwy0loiwk.lambda-url.ap-southeast-2.on.aws";
    }
    if (origin.startsWith("http")) {
      return origin;
    }
  }
  return "http://127.0.0.1:8000";
}

export function App() {
  const [apiUrl] = useState(getDefaultApiUrl);
  const [step, setStep] = useState<StepId>(1);

  const [guests, setGuests] = useState<Guest[]>([]);
  const [tables, setTables] = useState<Table[]>(() => buildDefaultTables());
  const [constraints, setConstraints] = useState<ConstraintRule[]>([]);

  const [solving, setSolving] = useState(false);
  const [solveError, setSolveError] = useState<string | null>(null);
  const [solution, setSolution] = useState<SolveResponse | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [showSplash, setShowSplash] = useState(true);

  const handleClearAll = useCallback(() => {
    setGuests([]);
    setConstraints([]);
    setSolution(null);
    setSolveError(null);
    setResetKey((k) => k + 1);
  }, []);

  const handleResetWorkspace = useCallback(() => {
    setGuests([]);
    setTables(buildDefaultTables());
    setConstraints([]);
    setSolution(null);
    setSolveError(null);
    setStep(1);
    setResetKey((k) => k + 1);
  }, []);

  useEffect(() => {
    (window as unknown as Record<string, unknown>).__shaadiDemo = {
      loadGuests: (nextGuests: Guest[]) => {
        setGuests(nextGuests.slice(0, 400));
        setSolution(null);
        setSolveError(null);
      },
      addRule: (rule: ConstraintRule) => {
        setConstraints((prev) => [rule, ...prev]);
        setSolution(null);
      },
      setStep: (nextStep: StepId) => setStep(nextStep),
      reset: handleResetWorkspace,
    };
    return () => {
      delete (window as unknown as Record<string, unknown>).__shaadiDemo;
    };
  }, [handleResetWorkspace]);

  const handleAddGuest = useCallback((guest: Guest) => {
    setGuests((prev) => (prev.length >= 400 ? prev : [guest, ...prev]));
    setSolution(null);
  }, []);

  const handleRemoveGuest = useCallback((guestId: string) => {
    setGuests((prev) => prev.filter((g) => g.id !== guestId));
    setConstraints((prev) =>
      prev.filter((r) => r.guest_a !== guestId && r.guest_b !== guestId)
    );
    setSolution(null);
  }, []);

  const handleReplaceGuests = useCallback((nextGuests: Guest[]) => {
    const capped = nextGuests.slice(0, 400);
    const validIds = new Set(capped.map((g) => g.id));
    setGuests(capped);
    setConstraints((prev) =>
      prev.filter(
        (r) =>
          validIds.has(r.guest_a) &&
          (r.type === "zone_preference" || (r.guest_b ? validIds.has(r.guest_b) : false))
      )
    );
    setSolution(null);
  }, []);

  const handleAddRule = useCallback((rule: ConstraintRule) => {
    setConstraints((prev) => [rule, ...prev]);
    setSolution(null);
  }, []);

  const handleAddRules = useCallback((newRules: ConstraintRule[]) => {
    if (newRules.length === 0) return;
    setConstraints((prev) => [...newRules, ...prev]);
    setSolution(null);
  }, []);

  const handleAutoApplySmartRules = useCallback(() => {
    const smartRules = buildSmartZoneRules(guests, tables, constraints);
    if (smartRules.length > 0) {
      setConstraints((prev) => [...smartRules, ...prev]);
      setSolution(null);
    }
    return smartRules.length;
  }, [constraints, guests, tables]);

  const handleRemoveRule = useCallback((ruleId: string) => {
    setConstraints((prev) => prev.filter((r) => r.id !== ruleId));
    setSolution(null);
  }, []);

  const handleSwapOrMoveGuest = useCallback(
    (
      sourceTableId: string,
      sourceGuestId: string,
      targetTableId: string,
      targetGuestId: string | null
    ) => {
      setSolution((prev) =>
        prev
          ? applyGuestSwapOrMove(
              prev,
              constraints,
              sourceTableId,
              sourceGuestId,
              targetTableId,
              targetGuestId
            )
          : prev
      );
    },
    [constraints]
  );

  const handleOptimize = useCallback(async () => {
    setSolving(true);
    setSolveError(null);
    try {
      const payload: SolveRequest = {
        guests,
        tables,
        constraints,
        same_group_bonus: 2.0,
        vip_mandap_bonus: 5.0,
        seed: 42,
        auto_converge: true,
        max_time_ms: 8000,
        iterations: null,
      };
      const result = await solveSeatingApi(apiUrl, payload);
      setSolution(result);
    } catch (err) {
      setSolveError(err instanceof Error ? err.message : "Failed to optimize seating");
    } finally {
      setSolving(false);
    }
  }, [apiUrl, constraints, guests, tables]);

  const [lateRsvpWave, setLateRsvpWave] = useState(0);

  const handleLoadWinterWedding = useCallback(async () => {
    const zonePlan: Table["zone"][] = [
      ...Array(8).fill("mandap_front"),
      ...Array(8).fill("bride_pavilion"),
      ...Array(8).fill("groom_pavilion"),
      ...Array(10).fill("buffet_zone"),
      ...Array(8).fill("garden_lounge"),
    ];
    const nextTables: Table[] = zonePlan.map((zone, idx) => ({
      id: `T${String(idx + 1).padStart(2, "0")}`,
      name: `Table ${String(idx + 1).padStart(2, "0")}`,
      capacity: 10,
      zone,
      warm: zone !== "garden_lounge",
      wheelchair_accessible: zone === "buffet_zone" || zone === "mandap_front",
    }));
    const nextGuests: Guest[] = Array.from({ length: 400 }, (_, i) => {
      const id = `G${String(i + 1).padStart(3, "0")}`;
      const isGrandparent = i < 12;
      const isWheelchair = i >= 12 && i < 20;
      const isUncleA = i === 20;
      const isUncleB = i === 21;
      return {
        id,
        name: isUncleA
          ? "Uncle Ramesh Sharma"
          : isUncleB
            ? "Uncle Suresh Verma"
            : isGrandparent
              ? `Grandparent ${i + 1}`
              : isWheelchair
                ? `Wheelchair Guest ${i - 11}`
                : `Guest ${i + 1}`,
        side: i % 2 === 0 ? "bride" : "groom",
        group: `Family ${Math.floor(i / 6) + 1}`,
        vip: isGrandparent,
        wheelchair: isWheelchair,
        avoid_draught: isGrandparent,
        wants_warm: i < 350,
      };
    });
    const nextRules: ConstraintRule[] = [
      {
        id: "R_UNCLES",
        type: "must_separate",
        guest_a: "G021",
        guest_b: "G022",
        weight: 100,
        reason: "Keep Uncle Ramesh & Uncle Suresh at separate tables",
      },
    ];
    setTables(nextTables);
    setGuests(nextGuests);
    setConstraints(nextRules);
    setLateRsvpWave(0);
    setStep(3);
    setSolving(true);
    setSolveError(null);
    try {
      const result = await solveSeatingApi(apiUrl, {
        guests: nextGuests,
        tables: nextTables,
        constraints: nextRules,
        same_group_bonus: 2.0,
        vip_mandap_bonus: 5.0,
        warm_preference_bonus: 8.0,
        seed: 42,
        auto_converge: true,
        max_time_ms: 8000,
        iterations: null,
      });
      setSolution(result);
    } catch (err) {
      setSolveError(err instanceof Error ? err.message : "Failed to solve winter wedding");
    } finally {
      setSolving(false);
    }
  }, [apiUrl]);

  const handleLastMinuteRsvp = useCallback(async () => {
    if (!solution) return;
    const wave = lateRsvpWave + 1;
    const prevMap: Record<string, string> = {};
    for (const assign of solution.assignments) {
      for (const g of assign.guests) {
        prevMap[g.id] = assign.table_id;
      }
    }
    const prefix = `LATE${wave}`;
    const lateFamily: Guest[] = [
      { id: `${prefix}_1`, name: `Dada Kapoor (RSVP #${wave})`, side: "bride", group: `LateKapoor_${wave}`, vip: true, avoid_draught: true, wants_warm: true },
      { id: `${prefix}_2`, name: `Dadi Kapoor (RSVP #${wave})`, side: "bride", group: `LateKapoor_${wave}`, vip: true, wheelchair: true, avoid_draught: true, wants_warm: true },
      { id: `${prefix}_3`, name: `Rohan Kapoor (RSVP #${wave})`, side: "bride", group: `LateKapoor_${wave}`, vip: false, wants_warm: true },
      { id: `${prefix}_4`, name: `Meera Kapoor (RSVP #${wave})`, side: "bride", group: `LateKapoor_${wave}`, vip: false, wants_warm: true },
      { id: `${prefix}_5`, name: `Aarav Kapoor (RSVP #${wave})`, side: "bride", group: `LateKapoor_${wave}`, vip: false },
    ];
    const lateRules: ConstraintRule[] = [2, 3, 4, 5].map((k) => ({
      id: `R_${prefix}_${k}`,
      type: "must_sit_together",
      guest_a: `${prefix}_1`,
      guest_b: `${prefix}_${k}`,
      weight: 100,
      reason: "Keep last-minute RSVP family seated together",
    }));
    const mergedGuests = [...guests, ...lateFamily];
    const mergedRules = [...constraints, ...lateRules];
    const seatsNeeded = mergedGuests.reduce((acc, g) => acc + (g.wheelchair ? 2 : 1), 0);
    const nextTables = [...tables];
    while (nextTables.reduce((acc, t) => acc + t.capacity, 0) < seatsNeeded) {
      const idx = nextTables.length + 1;
      const tid = `T${String(idx).padStart(2, "0")}`;
      nextTables.push({
        id: tid,
        name: `Reserve Table ${String(idx).padStart(2, "0")}`,
        capacity: 10,
        zone: "buffet_zone",
        warm: true,
        wheelchair_accessible: true,
      });
    }
    setTables(nextTables);
    setGuests(mergedGuests);
    setConstraints(mergedRules);
    setLateRsvpWave(wave);
    setSolving(true);
    setSolveError(null);
    try {
      const result = await solveSeatingApi(apiUrl, {
        guests: mergedGuests,
        tables: nextTables,
        constraints: mergedRules,
        same_group_bonus: 2.0,
        vip_mandap_bonus: 5.0,
        warm_preference_bonus: 8.0,
        previous_assignments: prevMap,
        churn_penalty: 25.0,
        seed: 42 + wave,
        auto_converge: true,
        max_time_ms: 8000,
        iterations: null,
      });
      setSolution(result);
    } catch (err) {
      setSolveError(err instanceof Error ? err.message : "Failed to adjust for late RSVP");
    } finally {
      setSolving(false);
    }
  }, [apiUrl, constraints, guests, lateRsvpWave, solution, tables]);

  return (
    <div className="relative min-h-screen overflow-x-hidden text-charcoal">
      {showSplash && <IntroSplash onComplete={() => setShowSplash(false)} />}
      <WeddingSideStages activeStep={step} />
      <Header onResetWorkspace={handleResetWorkspace} />

      <StepperNav
        currentStep={step}
        onStepChange={setStep}
        guestCount={guests.length}
        ruleCount={constraints.length}
        hasSolution={solution !== null}
      />
      <div className="relative z-10 mx-auto mt-3 flex max-w-[1060px] flex-wrap items-center justify-between gap-2 px-4">
        <span className="text-xs font-medium text-maroon/80">
          Winter Wedding Mode: Warm/No-Draught Zones &bull; Wheelchair 2x Clearance &bull; Minimal-Churn Late RSVP
        </span>
        <button
          type="button"
          onClick={handleLoadWinterWedding}
          disabled={solving}
          className="cursor-pointer rounded-lg border border-gold bg-maroon px-3.5 py-1.5 text-xs font-bold text-gold-light shadow-sm transition hover:brightness-110 disabled:opacity-60"
        >
          Load &amp; Solve Winter Wedding (400 Guests)
        </button>
      </div>

      <main key={resetKey} className="relative z-10 mx-auto max-w-[1060px] px-4 py-6">
        <PageReveal pageKey={step}>
          {step === 1 && (
            <GuestsStep
              guests={guests}
              tables={tables}
              onAddGuest={handleAddGuest}
              onRemoveGuest={handleRemoveGuest}
              onReplaceGuests={handleReplaceGuests}
              onAutoApplySmartRules={handleAutoApplySmartRules}
              onClearAll={handleClearAll}
              onNextStep={() => setStep(2)}
            />
          )}

          {step === 2 && (
            <RulesStep
              guests={guests}
              constraints={constraints}
              onAddRule={handleAddRule}
              onAddRules={handleAddRules}
              onAutoApplySmartRules={handleAutoApplySmartRules}
              onRemoveRule={handleRemoveRule}
              onPrevStep={() => setStep(1)}
              onNextStep={() => setStep(3)}
            />
          )}

          {step === 3 && (
            <FloorPlanStep
              guestCount={guests.length}
              solving={solving}
              error={solveError}
              solution={solution}
              onOptimize={handleOptimize}
              onLastMinuteRsvp={handleLastMinuteRsvp}
              onSwapOrMoveGuest={handleSwapOrMoveGuest}
              onPrevStep={() => setStep(2)}
            />
          )}
        </PageReveal>
      </main>
    </div>
  );
}

export default App;
