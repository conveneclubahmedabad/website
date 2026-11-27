import Image from "next/image";
import { Fragment, type CSSProperties } from "react";
import { HeroParticleTitles } from "@/components/HeroParticleTitles";

export function HoloMosaicBackground() {
  return (
    <div className="club-mosaic" aria-hidden="true">
      <div className="club-mosaic-grid">
        {Array.from({ length: 120 }, (_, index) => (
          <span key={index} style={{
            "--tile": (index * 13 + Math.floor(index / 12) * 17) % 31,
            "--hue": 251 + (index * 19) % 46,
          } as CSSProperties} />
        ))}
      </div>
    </div>
  );
}

export function HeroScroll() {
  return (
    <section className="club-hero-track" aria-label="Convene Club">
      <div className="club-hero-stage">
        <div className="club-hero-art">
          <picture>
            <source media="(max-width: 720px) and (orientation: portrait)" srcSet="/convene-cover-portrait.webp" />
            <Image src="/convene-cover.webp" alt="" fill priority sizes="100vw" />
          </picture>
        </div>
        <div className="club-hero-shade" />
        <HeroParticleTitles />
      </div>
    </section>
  );
}

export function BlurTextReveal({ text, offset = 0 }: { text: string; offset?: number }) {
  return (
    <span className="club-blur-line">
      <span className="sr-only">{text} </span>
      <span aria-hidden="true">
        {text.split(" ").map((word, index) => (
          <Fragment key={index}>
            {index > 0 && " "}
            <span className="club-blur-word" style={{ animationDelay: `${(index + offset) * 85}ms` }}>
              {word}
            </span>
          </Fragment>
        ))}
      </span>
    </span>
  );
}

