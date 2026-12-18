import { useSmoothScrollProgress } from "./ScrollReveal";
import {
  BridePalkiIllustration,
  MandalaWheel,
  MarigoldVineStreamer,
  RoyalElephantIllustration,
  ShehnaiDholIllustration,
  WelcomeArchwayIllustration,
} from "./WeddingIcons";

export function CardCorners({ color = "#D4A03E" }: { color?: string }) {
  const cornerSvg = (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M2 18V7C2 4.23858 4.23858 2 7 2H18"
        stroke={color}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="6.2" cy="6.2" r="1.7" fill={color} />
    </svg>
  );

  return (
    <>
      <span className="pointer-events-none absolute top-1.5 left-1.5 opacity-75">{cornerSvg}</span>
      <span className="pointer-events-none absolute top-1.5 right-1.5 rotate-90 opacity-75">
        {cornerSvg}
      </span>
      <span className="pointer-events-none absolute bottom-1.5 left-1.5 -rotate-90 opacity-75">
        {cornerSvg}
      </span>
      <span className="pointer-events-none absolute right-1.5 bottom-1.5 rotate-180 opacity-75">
        {cornerSvg}
      </span>
    </>
  );
}

function LushToranWing({ flip = false }: { flip?: boolean }) {
  const lanterns = [
    { x: 52, y: 26, len: 26, delay: "0s", kind: "lantern" },
    { x: 138, y: 34, len: 36, delay: "0.9s", kind: "diya" },
    { x: 232, y: 24, len: 22, delay: "1.7s", kind: "lantern" },
  ];

  const blossoms = [
    { cx: 18, cy: 14, r: 9, c: "#F59E0B" },
    { cx: 40, cy: 23, r: 10, c: "#EA580C" },
    { cx: 64, cy: 28, r: 8.5, c: "#FFFDF5" },
    { cx: 88, cy: 32, r: 10, c: "#F59E0B" },
    { cx: 114, cy: 34, r: 9, c: "#EA580C" },
    { cx: 140, cy: 33, r: 9.5, c: "#FFFDF5" },
    { cx: 166, cy: 30, r: 9, c: "#F59E0B" },
    { cx: 192, cy: 27, r: 8.5, c: "#EA580C" },
    { cx: 218, cy: 23, r: 8, c: "#FFFDF5" },
    { cx: 244, cy: 17, r: 8, c: "#F59E0B" },
    { cx: 270, cy: 12, r: 7, c: "#EA580C" },
    { cx: 294, cy: 8, r: 6.5, c: "#FFFDF5" },
  ];

  return (
    <svg
      width="320"
      height="92"
      viewBox="0 0 320 92"
      fill="none"
      aria-hidden="true"
      className={flip ? "-scale-x-100" : ""}
    >
      {/* Sweeping Mango Leaf Garland Vine */}
      <path
        d="M0 6 Q110 48 225 22 Q278 10 318 4"
        stroke="#15803D"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {[28, 76, 128, 178, 228, 278].map((lx, idx) => (
        <ellipse
          key={lx}
          cx={lx}
          cy={idx < 3 ? 22 + idx * 4 : 26 - (idx - 3) * 6}
          rx="9"
          ry="4"
          transform={`rotate(${idx % 2 === 0 ? 22 : -22} ${lx} 22)`}
          fill="#15803D"
          opacity="0.85"
        />
      ))}

      {/* Marigold & Jasmine Blossoms */}
      {blossoms.map((b, idx) => (
        <g key={idx}>
          <circle
            cx={b.cx}
            cy={b.cy}
            r={b.r}
            fill={b.c}
            stroke={b.c === "#FFFDF5" ? "#D4A03E" : "none"}
            strokeWidth="1"
          />
          <circle
            cx={b.cx}
            cy={b.cy}
            r={b.r * 0.42}
            fill={b.c === "#FFFDF5" ? "#F59E0B" : "#FDE68A"}
          />
        </g>
      ))}

      {/* 3 Staggered Hanging Brass Lanterns & Oil Diyas */}
      {lanterns.map((item, idx) => (
        <g
          key={idx}
          style={{ animationDelay: item.delay, transformOrigin: `${item.x}px ${item.y}px` }}
          className="animate-sway-slow"
        >
          <line
            x1={item.x}
            y1={item.y}
            x2={item.x}
            y2={item.y + item.len}
            stroke="#D4A03E"
            strokeWidth="1.5"
          />
          {item.kind === "lantern" ? (
            <g>
              <rect
                x={item.x - 7}
                y={item.y + item.len}
                width="14"
                height="16"
                rx="3"
                fill="#FEF3C7"
                stroke="#881337"
                strokeWidth="1.4"
              />
              <ellipse
                cx={item.x}
                cy={item.y + item.len + 8}
                rx="3"
                ry="4.5"
                fill="#F59E0B"
                className="animate-flame"
              />
              <circle cx={item.x} cy={item.y + item.len + 19} r="2" fill="#D4A03E" />
            </g>
          ) : (
            <g>
              <path
                d={`M${item.x - 8} ${item.y + item.len} C${item.x - 8} ${item.y + item.len + 9}, ${item.x + 8} ${item.y + item.len + 9}, ${item.x + 8} ${item.y + item.len} Z`}
                fill="#881337"
                stroke="#D4A03E"
                strokeWidth="1.2"
              />
              <path
                d={`M${item.x} ${item.y + item.len - 8} C${item.x + 3.2} ${item.y + item.len - 4}, ${item.x + 3.2} ${item.y + item.len}, ${item.x} ${item.y + item.len} C${item.x - 3.2} ${item.y + item.len}, ${item.x - 3.2} ${item.y + item.len - 4}, ${item.x} ${item.y + item.len - 8} Z`}
                fill="#F59E0B"
                className="animate-flame"
              />
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}

export function TopMarigoldToran() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-between overflow-hidden">
      <div className="w-52 sm:w-72 md:w-80">
        <LushToranWing />
      </div>
      <div className="w-52 sm:w-72 md:w-80">
        <LushToranWing flip />
      </div>
    </div>
  );
}

const PETALS = [
  { left: "3%", top: "16%", delay: "0s", dur: "10s", color: "#F43F5E", size: 11 },
  { left: "7%", top: "42%", delay: "2.1s", dur: "13s", color: "#F59E0B", size: 9 },
  { left: "4%", top: "68%", delay: "4.2s", dur: "11s", color: "#FB7185", size: 10 },
  { left: "10%", top: "28%", delay: "1.3s", dur: "14s", color: "#D4A03E", size: 8 },
  { left: "12%", top: "78%", delay: "5.5s", dur: "12s", color: "#F43F5E", size: 10 },
  { left: "8%", top: "55%", delay: "3.3s", dur: "15s", color: "#F59E0B", size: 9 },
  { left: "88%", top: "22%", delay: "0.8s", dur: "12s", color: "#F43F5E", size: 11 },
  { left: "92%", top: "48%", delay: "2.7s", dur: "10s", color: "#D4A03E", size: 9 },
  { left: "95%", top: "70%", delay: "4.6s", dur: "14s", color: "#F59E0B", size: 10 },
  { left: "86%", top: "36%", delay: "1.9s", dur: "15s", color: "#FB7185", size: 8 },
  { left: "90%", top: "82%", delay: "5.0s", dur: "11s", color: "#F43F5E", size: 10 },
  { left: "93%", top: "14%", delay: "3.8s", dur: "13s", color: "#F59E0B", size: 9 },
  { left: "6%", top: "88%", delay: "6.2s", dur: "12s", color: "#D4A03E", size: 8 },
  { left: "91%", top: "60%", delay: "0.4s", dur: "16s", color: "#FB7185", size: 9 },
];

export function WeddingSideStages({ activeStep }: { activeStep: 1 | 2 | 3 }) {
  const { progress, scrollY } = useSmoothScrollProgress();

  // Progressive downward vine unfurl: 75% clipped at top -> 0% clipped at bottom
  const vineClipBottom = Math.max(0, 72 - progress * 72);
  const floatOffset = Math.min(40, scrollY * 0.08);
  const slideInX = Math.max(0, 18 - progress * 36);
  const mandalaDeg = progress * 120;
  const mandalaScale = 0.85 + progress * 0.25;

  return (
    <div className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden select-none lg:block">
      {/* Scroll-linked Rotating Antique-Gold Mandalas */}
      <div
        style={{
          transform: `translate3d(-35%, 0, 0) rotate(${mandalaDeg}deg) scale(${mandalaScale})`,
          opacity: 0.19,
        }}
        className="absolute bottom-10 left-0 h-64 w-64"
      >
        <MandalaWheel className="h-full w-full" />
      </div>

      <div
        style={{
          transform: `translate3d(35%, 0, 0) rotate(${-mandalaDeg}deg) scale(${mandalaScale})`,
          opacity: 0.19,
        }}
        className="absolute top-32 right-0 h-64 w-64"
      >
        <MandalaWheel className="h-full w-full" />
      </div>

      {/* Scroll-Growing Marigold Vines along far margins */}
      <div
        style={{
          clipPath: `inset(0 0 ${vineClipBottom}% 0)`,
        }}
        className="absolute top-20 left-2"
      >
        <MarigoldVineStreamer />
      </div>

      <div
        style={{
          clipPath: `inset(0 0 ${vineClipBottom}% 0)`,
        }}
        className="absolute top-20 right-2"
      >
        <MarigoldVineStreamer />
      </div>

      {/* Drifting Rose Petals & Gold Sparkles */}
      {PETALS.map((p, idx) => (
        <span
          key={idx}
          style={{
            left: p.left,
            top: p.top,
            animationDelay: p.delay,
            animationDuration: p.dur,
          }}
          className="animate-float-petal absolute"
        >
          <svg width={p.size} height={p.size} viewBox="0 0 12 12" fill="none">
            <ellipse cx="6" cy="6" rx="5" ry="3" fill={p.color} opacity="0.72" />
          </svg>
        </span>
      ))}

      {/* Page-Specific Cute Illustrated Wedding Characters */}
      <div
        style={{
          transform: `translate3d(${-slideInX}px, ${-floatOffset}px, 0)`,
        }}
        className="absolute bottom-14 left-5 transition-transform duration-200"
      >
        {activeStep === 1 && <BridePalkiIllustration />}
        {activeStep === 2 && <RoyalElephantIllustration />}
        {activeStep === 3 && <RoyalElephantIllustration />}
      </div>

      <div
        style={{
          transform: `translate3d(${slideInX}px, ${-floatOffset * 0.85}px, 0)`,
        }}
        className="absolute right-5 bottom-14 transition-transform duration-200"
      >
        {activeStep === 1 && <ShehnaiDholIllustration />}
        {activeStep === 2 && <BridePalkiIllustration />}
        {activeStep === 3 && <WelcomeArchwayIllustration />}
      </div>

      {/* Subtle Scroll-to-Reveal Cue when at top */}
      <div
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-gold/60 bg-ivory-card/90 px-3.5 py-1 text-[11px] font-semibold text-maroon shadow-sm backdrop-blur-xs transition-opacity duration-300 ${
          scrollY < 80 ? "opacity-90" : "opacity-0"
        }`}
      >
        <span className="inline-block animate-bounce">&darr;</span> Scroll to reveal more
      </div>
    </div>
  );
}
