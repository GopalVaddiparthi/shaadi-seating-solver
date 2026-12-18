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
  if (typeof window !== "undefined") {
    const { hostname, origin } = window.location;
    if (hostname === "127.0.0.1" || hostname === "localhost") {
      return origin;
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
