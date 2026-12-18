import { Check, Crown, Scale } from "lucide-react";

export type StepId = 1 | 2 | 3;

interface StepperNavProps {
  currentStep: StepId;
  onStepChange: (step: StepId) => void;
  guestCount: number;
  ruleCount: number;
  hasSolution: boolean;
}

export function StepperNav({
  currentStep,
  onStepChange,
  guestCount,
  ruleCount,
  hasSolution,
}: StepperNavProps) {
  const steps: Array<{
    id: StepId;
    title: string;
    renderIcon: (cls: string) => React.ReactNode;
    badge: string;
  }> = [
    {
      id: 1,
      title: "1. Guests",
      renderIcon: (cls) => (
        <svg viewBox="0 0 24 24" fill="none" className={cls} aria-hidden="true">
          <path d="M12 4C9.5 8 9.5 13 12 16C14.5 13 14.5 8 12 4Z" fill="currentColor" opacity="0.9" />
          <path d="M6.5 8.5C6.5 12.5 8.8 15.5 12 16.5C10.5 13.5 9.2 10.5 6.5 8.5Z" fill="currentColor" opacity="0.6" />
          <path d="M17.5 8.5C17.5 12.5 15.2 15.5 12 16.5C13.5 13.5 14.8 10.5 17.5 8.5Z" fill="currentColor" opacity="0.6" />
          <path d="M4 17.5C7 18.5 17 18.5 20 17.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      ),
      badge: `${guestCount} guests`,
    },
    {
      id: 2,
      title: "2. Rules",
      renderIcon: (cls) => <Scale className={cls} />,
      badge: `${ruleCount} rules`,
    },
    {
      id: 3,
      title: "3. Floor Plan",
      renderIcon: (cls) => <Crown className={cls} />,
      badge: hasSolution ? "Solved" : "Ready",
    },
  ];

  return (
    <nav aria-label="Workflow steps" className="relative z-10 mx-auto max-w-[1060px] px-4 pt-6">
      <ol className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {steps.map((step) => {
          const isActive = currentStep === step.id;
          const isCompleted = currentStep > step.id || (step.id === 3 && hasSolution);

          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onStepChange(step.id)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border-2 px-4 py-3.5 text-left transition duration-300 ${
                  isActive
                    ? "border-gold bg-gradient-to-r from-maroon-dark via-maroon to-maroon-dark text-ivory shadow-[0_8px_24px_-6px_rgba(212,160,62,0.48)]"
                    : "border-gold/40 bg-ivory-card text-charcoal hover:border-gold hover:bg-blush/25"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                      isActive
                        ? "border-gold-light/70 bg-maroon-dark/80 text-gold-light"
                        : isCompleted
                          ? "border-emerald/35 bg-emerald/10 text-emerald"
                          : "border-gold/35 bg-ivory text-maroon"
                    }`}
                  >
                    {isCompleted && !isActive ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      step.renderIcon("h-4 w-4")
                    )}
                  </div>
                  <div className="font-display text-lg font-bold tracking-wide">{step.title}</div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isActive
                      ? "bg-gold/25 text-gold-light"
                      : "border border-gold/35 bg-ivory text-maroon"
                  }`}
                >
                  {step.badge}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
