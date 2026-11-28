"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const ParticleText = dynamic(() => import("@/components/ParticleText"), { ssr: false });

type TitleKey = "start" | "middle" | "end";
const titleOrder: TitleKey[] = ["start", "middle", "end"];
const titleLabels: Record<TitleKey, string> = {
  start: "Convene Club",
  middle: "Where Ideas Meet",
  end: "Opportunities & Innovation",
};
const particleProps = {
  className: "club-hero-particles", active: true, as: "span", ariaHidden: true, particleSize: 3, density: 4, color: "#fff",
  highlightColor: "#a5f3d8", intro: "gather", scatter: 135, gatherDuration: 1150, stagger: 280, idleDrift: 0, trigger: "mount",
  pointerRepel: 78, repelRadius: 148, clickBurst: false, fontSize: "clamp(3rem, 10vw, 8rem)", fontWeight: 760, glow: true,
} as const;

export function HeroParticleTitles() {
  const startRef = useRef<HTMLHeadingElement>(null);
  const middleRef = useRef<HTMLParagraphElement>(null);
  const endRef = useRef<HTMLParagraphElement>(null);
  const activeTitleRef = useRef<TitleKey>("start");
  const [activeTitle, setActiveTitle] = useState<TitleKey>("start");
  const [ready, setReady] = useState<TitleKey | null>(null);
  const [phoneLayout, setPhoneLayout] = useState(false);
  const [smallPhoneLayout, setSmallPhoneLayout] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  // Start the particle canvas only once the page has loaded and the main thread is idle,
  // so it never competes with the first paint (the server-rendered title is shown until then).
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    let idleId = 0;
    let timeoutId = 0;
    const start = () => {
      if (typeof window.requestIdleCallback === "function") idleId = window.requestIdleCallback(() => setIdle(true), { timeout: 1500 });
      else timeoutId = globalThis.setTimeout(() => setIdle(true), 200) as unknown as number;
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      if (idleId) window.cancelIdleCallback(idleId);
      if (timeoutId) globalThis.clearTimeout(timeoutId);
    };
  }, []);

  useEffect(() => {
    let frame = 0;
    const elements: Record<TitleKey, HTMLElement | null> = { start: startRef.current, middle: middleRef.current, end: endRef.current };
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // The most visible title (driven by the CSS scroll timeline) gets the particle canvas.
        let nextTitle: TitleKey = "start";
        let best = -1;
        for (const key of titleOrder) {
          const element = elements[key];
          const opacity = element ? Number.parseFloat(getComputedStyle(element).opacity) : 0;
          if (opacity > best + 0.001) {
            best = opacity;
            nextTitle = key;
          }
        }
        if (nextTitle !== activeTitleRef.current) {
          activeTitleRef.current = nextTitle;
          setReady(null);
          setActiveTitle(nextTitle);
        }
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const phone = window.matchMedia("(max-width: 720px)");
    const smallPhone = window.matchMedia("(max-width: 359px)");
    const updateLayout = () => {
      setReducedMotion(reduced.matches);
      setPhoneLayout(phone.matches);
      setSmallPhoneLayout(smallPhone.matches);
      setReady(null);
    };
    updateLayout();
    reduced.addEventListener("change", updateLayout);
    phone.addEventListener("change", updateLayout);
    smallPhone.addEventListener("change", updateLayout);
    return () => {
      reduced.removeEventListener("change", updateLayout);
      phone.removeEventListener("change", updateLayout);
      smallPhone.removeEventListener("change", updateLayout);
    };
  }, []);

  const particleText: Record<TitleKey, string> = {
    start: smallPhoneLayout ? "Convene\nClub" : "Convene Club",
    middle: phoneLayout ? "Where\nIdeas Meet" : "Where Ideas Meet",
    end: "Opportunities\n& Innovation",
  };
  const particles = (key: TitleKey) => idle && !reducedMotion && activeTitle === key && (
    <ParticleText {...particleProps} text={particleText[key]} onReady={() => setReady(key)} />
  );
  const fallbackClass = (key: TitleKey) => `club-hero-particle-fallback${ready === key ? " is-ready" : ""}`;
  const pointer = (key: TitleKey) => ({ pointerEvents: activeTitle === key ? "auto" : "none" } as const);

  return (
    <>
      <h1 ref={startRef} aria-label={titleLabels[activeTitle]} className="club-hero-title club-hero-title--start" style={pointer("start")}>
        <span className={fallbackClass("start")} aria-hidden="true">Convene<span className="club-mobile-linebreak club-mobile-linebreak--small" /> Club</span>
        {particles("start")}
      </h1>
      <p ref={middleRef} aria-hidden="true" className="club-hero-title club-hero-title--middle" style={pointer("middle")}>
        <span className={fallbackClass("middle")}>Where<span className="club-mobile-linebreak" /> Ideas Meet</span>
        {particles("middle")}
      </p>
      <p ref={endRef} aria-hidden="true" className="club-hero-title club-hero-title--end" style={pointer("end")}>
        <span className={fallbackClass("end")}>Opportunities<span className="club-linebreak" /> &amp; Innovation</span>
        {particles("end")}
      </p>
    </>
  );
}
