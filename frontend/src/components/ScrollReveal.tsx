import { useEffect, useRef, useState, type ReactNode } from "react";

export type RevealVariant = "curtain" | "rise" | "bloom";

interface ScrollRevealProps {
  children: ReactNode;
  delayMs?: number;
  variant?: RevealVariant;
  className?: string;
}

export function ScrollReveal({
  children,
  delayMs = 0,
  variant = "rise",
  className = "",
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let cancelled = false;
    const reveal = () => {
      if (!cancelled) setVisible(true);
    };

    const rafId = window.requestAnimationFrame(() => {
      if (cancelled) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight + 80) {
        reveal();
      }
    });

    const failsafeTimer = window.setTimeout(reveal, Math.min(delayMs + 600, 1200));

    if (typeof IntersectionObserver === "undefined") {
      reveal();
      return () => {
        cancelled = true;
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(failsafeTimer);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            reveal();
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.01, rootMargin: "120px 0px 120px 0px" }
    );

    observer.observe(el);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(failsafeTimer);
      observer.disconnect();
    };
  }, [delayMs]);

  const variantClass =
    variant === "curtain"
      ? "reveal-curtain"
      : variant === "bloom"
        ? "reveal-bloom"
        : "reveal-rise";

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`reveal-base ${variantClass} ${visible ? "reveal-visible" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

export function PageReveal({
  pageKey,
  children,
}: {
  pageKey: string | number;
  children: ReactNode;
}) {
  return (
    <div key={pageKey} className="animate-page-curtain">
      {children}
    </div>
  );
}

export interface SmoothScrollState {
  progress: number;
  scrollY: number;
}

export function useSmoothScrollProgress(): SmoothScrollState {
  const [state, setState] = useState<SmoothScrollState>({ progress: 0, scrollY: 0 });
  const targetRef = useRef({ progress: 0, scrollY: 0 });
  const currentRef = useRef({ progress: 0, scrollY: 0 });

  useEffect(() => {
    let rafId: number | null = null;

    const readTarget = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const y = Math.max(0, window.scrollY);
      targetRef.current = {
        progress: Math.min(1, y / maxScroll),
        scrollY: y,
      };
    };

    const tick = () => {
      const t = targetRef.current;
      const c = currentRef.current;
      const nextP = c.progress + (t.progress - c.progress) * 0.12;
      const nextY = c.scrollY + (t.scrollY - c.scrollY) * 0.12;

      const settled =
        Math.abs(t.progress - nextP) < 0.0005 && Math.abs(t.scrollY - nextY) < 0.25;

      if (settled) {
        currentRef.current = { progress: t.progress, scrollY: t.scrollY };
        setState(currentRef.current);
        rafId = null;
      } else {
        currentRef.current = { progress: nextP, scrollY: nextY };
        setState(currentRef.current);
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const startLoop = () => {
      readTarget();
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    readTarget();
    currentRef.current = { ...targetRef.current };
    setState(currentRef.current);

    window.addEventListener("scroll", startLoop, { passive: true });
    window.addEventListener("resize", startLoop, { passive: true });
    return () => {
      window.removeEventListener("scroll", startLoop);
      window.removeEventListener("resize", startLoop);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return state;
}
