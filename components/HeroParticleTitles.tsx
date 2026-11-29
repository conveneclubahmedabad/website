"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const ParticleText = dynamic(() => import("@/components/ParticleText"), { ssr: false });

export function HeroParticleTitles() {
  const startRef = useRef<HTMLHeadingElement>(null);
  const endRef = useRef<HTMLParagraphElement>(null);
  const activeTitleRef = useRef<"start" | "end">("start");
  const [activeTitle, setActiveTitle] = useState<"start" | "end">("start");
  const [startReady, setStartReady] = useState(false);
  const [endReady, setEndReady] = useState(false);
  const [phoneLayout, setPhoneLayout] = useState(false);
  const [smallPhoneLayout, setSmallPhoneLayout] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const startHeading = startRef.current;
        const endHeading = endRef.current;
        if (!startHeading || !endHeading) return;

        const startOpacity = Number.parseFloat(window.getComputedStyle(startHeading).opacity);
        const endOpacity = Number.parseFloat(window.getComputedStyle(endHeading).opacity);
        if (!Number.isFinite(startOpacity) || !Number.isFinite(endOpacity)) return;
        const nextTitle = endOpacity > startOpacity ? "end" : "start";
        if (nextTitle !== activeTitleRef.current) {
          activeTitleRef.current = nextTitle;
          if (nextTitle === "start") setStartReady(false);
          else setEndReady(false);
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
      setStartReady(false);
      setEndReady(false);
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

  const startText = smallPhoneLayout ? "Convene\nClub" : "Convene Club";
  const endText = phoneLayout ? "Where\nIdeas Meet" : "Where Ideas Meet";

  return (
    <>
      <h1 ref={startRef} aria-label={activeTitle === "start" ? "Convene Club" : "Where Ideas Meet"} className="club-hero-title club-hero-title--start" style={{ pointerEvents: activeTitle === "start" ? "auto" : "none" }}>
        <span className={`club-hero-particle-fallback${startReady ? " is-ready" : ""}`} aria-hidden="true">Convene<span className="club-mobile-linebreak club-mobile-linebreak--small" /> Club</span>
        {!reducedMotion && activeTitle === "start" && <ParticleText text={startText} className="club-hero-particles" active as="span" ariaHidden onReady={() => setStartReady(true)} particleSize={3} density={4} color="#fff" highlightColor="#a5f3d8" intro="gather" scatter={135} gatherDuration={1150} stagger={280} idleDrift={0} trigger="mount" pointerRepel={78} repelRadius={148} clickBurst={false} fontSize="clamp(3rem, 10vw, 8rem)" fontWeight={760} glow />}
      </h1>
      <p ref={endRef} aria-hidden="true" className="club-hero-title club-hero-title--end" style={{ pointerEvents: activeTitle === "end" ? "auto" : "none" }}>
        <span className={`club-hero-particle-fallback${endReady ? " is-ready" : ""}`}>Where<span className="club-mobile-linebreak" /> Ideas Meet</span>
        {!reducedMotion && activeTitle === "end" && <ParticleText text={endText} className="club-hero-particles" active as="span" ariaHidden onReady={() => setEndReady(true)} particleSize={3} density={4} color="#fff" highlightColor="#a5f3d8" intro="gather" scatter={135} gatherDuration={1150} stagger={280} idleDrift={0} trigger="mount" pointerRepel={78} repelRadius={148} clickBurst={false} fontSize="clamp(3rem, 10vw, 8rem)" fontWeight={760} glow />}
      </p>
    </>
  );
}
