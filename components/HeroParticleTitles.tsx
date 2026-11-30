"use client";

import { useEffect, useId, useRef, useState } from "react";
import ParticleText from "@/components/ParticleText";

type TitleKey = "start" | "middle" | "end";
const titleOrder: TitleKey[] = ["start", "middle", "end"];
const titleLabels: Record<TitleKey, string> = {
  start: "Convene Club",
  middle: "Where Ideas Meet",
  end: "Opportunities & Innovations",
};
function DottedFallback({ lines, className }: { lines: string[]; className: string }) {
  const patternId = `club-title-dots-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const height = lines.length === 1 ? 120 : 240;

  return (
    <svg className={className} viewBox={`0 0 1200 ${height}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <pattern id={patternId} width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.4" fill="#fff" />
        </pattern>
      </defs>
      {lines.map((line, index) => (
        <text key={`${line}-${index}`} x="600" y={lines.length === 1 ? "60" : index === 0 ? "60" : "180"}
          textAnchor="middle" dominantBaseline="middle" fill={`url(#${patternId})`}
          fontFamily="inherit" fontSize="120" fontWeight="760" letterSpacing="-9">
          {line}
        </text>
      ))}
    </svg>
  );
}

const particleProps = {
  className: "club-hero-particles", active: true, as: "span", ariaHidden: true, particleSize: 3, density: 4, color: "#fff",
  highlightColor: "#a5f3d8", intro: "gather", scatter: 135, gatherDuration: 1150, stagger: 280, idleDrift: 0, trigger: "mount",
  pointerRepel: 78, repelRadius: 148, clickBurst: false, fontSize: "clamp(3rem, 10vw, 8rem)", fontWeight: 760, glow: true,
  onReady: () => {},
} as const;

export function HeroParticleTitles() {
  const startRef = useRef<HTMLHeadingElement>(null);
  const middleRef = useRef<HTMLParagraphElement>(null);
  const endRef = useRef<HTMLParagraphElement>(null);
  const activeTitleRef = useRef<TitleKey>("start");
  const [activeTitle, setActiveTitle] = useState<TitleKey>("start");
  const [phoneLayout, setPhoneLayout] = useState(false);
  const [smallPhoneLayout, setSmallPhoneLayout] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // The most visible title (driven by the CSS scroll timeline) gets the particle canvas.
        let nextTitle: TitleKey = "start";
        let best = -1;
        let foundElement = false;
        const elements: Record<TitleKey, HTMLElement | null> = {
          start: startRef.current,
          middle: middleRef.current,
          end: endRef.current,
        };
        for (const key of titleOrder) {
          const element = elements[key];
          if (!(element instanceof HTMLElement) || !element.isConnected) continue;
          foundElement = true;
          const opacity = Number.parseFloat(window.getComputedStyle(element).opacity);
          if (!Number.isFinite(opacity)) continue;
          if (opacity > best + 0.001) {
            best = opacity;
            nextTitle = key;
          }
        }
        if (!foundElement) return;
        if (nextTitle !== activeTitleRef.current) {
          activeTitleRef.current = nextTitle;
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
    end: "Opportunities\n& Innovations",
  };
  const particles = (key: TitleKey) => !reducedMotion && activeTitle === key && (
    <ParticleText {...particleProps} text={particleText[key]} />
  );
  const fallbackClass = () => "club-hero-particle-fallback";
  const pointer = (key: TitleKey) => ({ pointerEvents: activeTitle === key ? "auto" : "none" } as const);

  return (
    <>
      <h1 ref={startRef} aria-label={titleLabels[activeTitle]} className="club-hero-title club-hero-title--start" style={pointer("start")}>
        <DottedFallback lines={["Convene Club"]} className={`${fallbackClass()} club-dotted-start-wide`} />
        <DottedFallback lines={["Convene", "Club"]} className={`${fallbackClass()} club-dotted-start-small`} />
        {particles("start")}
      </h1>
      <p ref={middleRef} aria-hidden="true" className="club-hero-title club-hero-title--middle" style={pointer("middle")}>
        <DottedFallback lines={["Where Ideas Meet"]} className={`${fallbackClass()} club-dotted-middle-wide`} />
        <DottedFallback lines={["Where", "Ideas Meet"]} className={`${fallbackClass()} club-dotted-middle-small`} />
        {particles("middle")}
      </p>
      <p ref={endRef} aria-hidden="true" className="club-hero-title club-hero-title--end" style={pointer("end")}>
        <DottedFallback lines={["Opportunities", "& Innovations"]} className={fallbackClass()} />
        {particles("end")}
      </p>
    </>
  );
}
