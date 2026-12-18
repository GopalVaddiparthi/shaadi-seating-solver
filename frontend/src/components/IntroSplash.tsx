import { useEffect, useState } from "react";

interface IntroSplashProps {
  onComplete: () => void;
}

export function IntroSplash({ onComplete }: IntroSplashProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    // Start curtain exit at 1.95s, unmount after 650ms transition
    const exitTimer = window.setTimeout(() => setExiting(true), 1950);
    const doneTimer = window.setTimeout(() => onComplete(), 2600);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === " " || e.key === "Enter") {
        setExiting(true);
        window.setTimeout(onComplete, 450);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onComplete]);

  return (
    <div
      onClick={() => {
        setExiting(true);
        window.setTimeout(onComplete, 450);
      }}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center select-none overflow-hidden transition-all duration-700 ease-[cubic-bezier(0.76,0,0.24,1)] ${
        exiting
          ? "-translate-y-full opacity-0 pointer-events-none"
          : "translate-y-0 opacity-100"
      }`}
      style={{
        background:
          "radial-gradient(circle at 50% 42%, #FFFDF8 0%, #FAF0DF 55%, #F2DFC2 100%)",
      }}
    >
      {/* Subtle rotating geometric mandala watermark */}
      <svg
        viewBox="0 0 400 400"
        className="pointer-events-none absolute w-[520px] h-[520px] opacity-[0.07] animate-splash-spin"
        fill="none"
      >
        <circle cx="200" cy="200" r="180" stroke="#9B6B1E" strokeWidth="1" strokeDasharray="4 6" />
        <circle cx="200" cy="200" r="140" stroke="#7A1C33" strokeWidth="0.8" />
        <circle cx="200" cy="200" r="95" stroke="#D4A03E" strokeWidth="1" strokeDasharray="2 4" />
        {Array.from({ length: 12 }).map((_, i) => (
          <path
            key={i}
            d="M200 20 Q218 90 200 140 Q182 90 200 20 Z"
            stroke="#9B6B1E"
            strokeWidth="0.9"
            transform={`rotate(${i * 30} 200 200)`}
          />
        ))}
      </svg>

      {/* Center Lockup */}
      <div className="relative z-10 flex flex-col items-center">
        {/* Animated Crown Emblem (SVG stroke draw) */}
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#D4A03E]/40 bg-[#FFFDF9]/90 shadow-[0_10px_30px_rgba(122,28,51,0.08)] animate-splash-emblem">
          <svg
            viewBox="0 0 48 48"
            className="h-9 w-9"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              d="M8 34 L12 16 L20 24 L24 12 L28 24 L36 16 L40 34 Z"
              stroke="#7A1C33"
              strokeWidth="2.2"
              className="animate-splash-draw"
            />
            <line
              x1="10"
              y1="38"
              x2="38"
              y2="38"
              stroke="#D4A03E"
              strokeWidth="2.2"
              className="animate-splash-draw"
            />
            <circle cx="24" cy="9" r="2" fill="#D4A03E" className="animate-splash-dot" />
            <circle cx="11" cy="13" r="1.6" fill="#D4A03E" className="animate-splash-dot" />
            <circle cx="37" cy="13" r="1.6" fill="#D4A03E" className="animate-splash-dot" />
          </svg>
        </div>

        {/* Editorial Masked Brand Title Reveal */}
        <div className="overflow-hidden px-4 py-1">
          <h1
            className="text-5xl md:text-6xl text-[#7A1C33] tracking-wide animate-splash-title"
            style={{ fontFamily: "'Great Vibes', 'Cormorant Garamond', Georgia, serif" }}
          >
            Shaadi Seating Solver
          </h1>
        </div>

        {/* Expanding Gold Hairline Divider */}
        <div className="mt-2 h-[1.5px] w-36 origin-center bg-gradient-to-r from-transparent via-[#D4A03E] to-transparent animate-splash-line" />

        {/* Sleek Native App Progress Bar */}
        <div className="mt-7 h-[2.5px] w-44 overflow-hidden rounded-full bg-[#7A1C33]/10">
          <div className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#7A1C33] via-[#D4A03E] to-[#7A1C33] animate-splash-progress" />
        </div>
      </div>

      {/* Subtle Bottom Corner Hint */}
      <span className="absolute bottom-6 text-[11px] uppercase tracking-[0.22em] text-[#7A1C33]/45 animate-splash-hint">
        Click anywhere to enter
      </span>
    </div>
  );
}
