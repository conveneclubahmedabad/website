"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

type RevealContextValue = {
  armed: ReadonlySet<string>;
  revealed: ReadonlySet<string>;
  register: (id: string, element: HTMLElement) => () => void;
};

const RevealContext = createContext<RevealContextValue | null>(null);

export function ClubScrollRevealProvider({ children }: { children: ReactNode }) {
  const [armed, setArmed] = useState<Set<string>>(() => new Set());
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const elements = useRef(new Map<string, HTMLElement>());
  const idsByElement = useRef(new WeakMap<HTMLElement, string>());
  const armedRef = useRef(new Set<string>());
  const revealedRef = useRef(new Set<string>());
  const watching = useRef(new Set<string>());
  const observer = useRef<IntersectionObserver | null>(null);
  const track = useRef<((id: string, element: HTMLElement) => void) | null>(null);

  const reveal = useCallback((id: string) => {
    watching.current.delete(id);
    const element = elements.current.get(id);
    if (element) observer.current?.unobserve(element);
    if (revealedRef.current.has(id)) return;
    const next = new Set(revealedRef.current).add(id);
    revealedRef.current = next;
    setRevealed(next);
  }, []);

  const arm = useCallback((id: string) => {
    if (armedRef.current.has(id)) return;
    const next = new Set(armedRef.current).add(id);
    armedRef.current = next;
    setArmed(next);
  }, []);

  const register = useCallback((id: string, element: HTMLElement) => {
    elements.current.set(id, element);
    idsByElement.current.set(element, id);
    track.current?.(id, element);
    return () => {
      if (elements.current.get(id) === element) elements.current.delete(id);
      observer.current?.unobserve(element);
      watching.current.delete(id);
      armedRef.current.delete(id);
      revealedRef.current.delete(id);
    };
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;

    let scrollFrame = 0;
    const intersectionObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const id = idsByElement.current.get(entry.target as HTMLElement);
          if (id) reveal(id);
        }
      }
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0 });
    observer.current = intersectionObserver;

    const trackElement = (id: string, element: HTMLElement) => {
      if (armedRef.current.has(id) || revealedRef.current.has(id) || watching.current.has(id)) return;
      const rect = element.getBoundingClientRect();
      if (rect.bottom < 0 || (rect.top <= window.innerHeight * 0.9 && rect.bottom > 0)) {
        reveal(id);
        return;
      }
      arm(id);
      watching.current.add(id);
      intersectionObserver.observe(element);
    };
    track.current = trackElement;
    elements.current.forEach((element, id) => trackElement(id, element));

    function checkPassedCards() {
      scrollFrame = 0;
      for (const id of watching.current) {
        const element = elements.current.get(id);
        if (!element) continue;
        const rect = element.getBoundingClientRect();
        if (rect.bottom < 0 || (rect.top <= window.innerHeight * 0.9 && rect.bottom > 0)) reveal(id);
      }
    }

    function onScroll() {
      if (!scrollFrame) scrollFrame = window.requestAnimationFrame(checkPassedCards);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      intersectionObserver.disconnect();
      observer.current = null;
      track.current = null;
      window.removeEventListener("scroll", onScroll);
      if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
      watching.current = new Set();
      armedRef.current.clear();
    };
  }, [arm, reveal]);

  const value = useMemo(() => ({ armed, revealed, register }), [armed, revealed, register]);
  return <RevealContext.Provider value={value}>{children}</RevealContext.Provider>;
}

export function ClubRevealCard({
  children,
  className,
  stagger = 0,
}: {
  children: ReactNode;
  className?: string;
  stagger?: number;
}) {
  const id = useId();
  const ref = useRef<HTMLElement>(null);
  const context = useContext(RevealContext);
  const register = context?.register;

  useEffect(() => {
    const element = ref.current;
    if (!element || !register) return;
    return register(id, element);
  }, [id, register]);

  const revealState = context?.armed.has(id) ? "club-card-reveal-pending" : "";
  const shownState = context?.revealed.has(id) ? "club-card-revealed" : "";

  return (
    <article
      ref={ref}
      className={[className, revealState, shownState].filter(Boolean).join(" ")}
      style={{ "--club-card-delay": `${Math.min(stagger, 2) * 90}ms` } as CSSProperties}
    >
      {children}
    </article>
  );
}
