import { Crown, RotateCcw, Sparkles } from "lucide-react";
import { TopMarigoldToran } from "./WeddingDecor";

interface HeaderProps {
  onResetWorkspace: () => void;
}

export function Header({ onResetWorkspace }: HeaderProps) {
  return (
    <header className="relative overflow-hidden border-b-2 border-gold/55 bg-gradient-to-b from-blush/60 via-ivory-card to-ivory shadow-sm">
      <TopMarigoldToran />

      <div className="relative z-20 mx-auto flex max-w-[1060px] items-center justify-between gap-4 px-4 py-6">
        <div className="w-10" aria-hidden="true" />

        <div className="flex flex-col items-center text-center">
          <div className="mb-1 flex items-center gap-2">
            <Sparkles className="animate-twinkle-soft h-3.5 w-3.5 text-gold" />
            <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-gold bg-ivory shadow-xs">
              <Crown className="h-4 w-4 text-maroon" />
            </div>
            <Sparkles
              style={{ animationDelay: "1.2s" }}
              className="animate-twinkle-soft h-3.5 w-3.5 text-gold"
            />
          </div>
          <h1 className="font-brand text-4xl font-normal tracking-wide text-maroon drop-shadow-2xs sm:text-5xl">
            Shaadi Seating Solver
          </h1>
        </div>

        <button
          type="button"
          onClick={onResetWorkspace}
          title="Reset / New"
          aria-label="Reset / New"
          className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-gold/60 bg-ivory-card text-maroon shadow-xs transition hover:-translate-y-0.5 hover:border-maroon hover:bg-blush/50 hover:shadow-sm active:scale-[0.97]"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
