import { useEffect, useRef } from "react";
import { ArrowDown, FileText } from "lucide-react";
import { profile, projects } from "../data/portfolio";
import HeroCanvas from "./hero3d/HeroCanvas";
import "./Hero.css";

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / Math.max(b - a, 1e-6)));
  return t * t * (3 - 2 * t);
}

// Deterministic bar heights for the subtle quiet instrument strip inside the index card
const tickHeights = Array.from({ length: 24 }, (_, i) => {
  const wave = 0.34 + 0.52 * Math.abs(Math.sin(i * 0.58 + 0.4));
  return i % 6 === 3 ? Math.min(1, wave + 0.16) : wave;
});

export default function Hero() {
  const trackRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(0);

  useEffect(() => {
    const track = trackRef.current;
    const frame = frameRef.current;
    if (!track || !frame) return;

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let currentP = 0;
    let targetP = 0;
    let raf = 0;
    let last = 0;

    const readTarget = () => {
      const compact = window.innerWidth <= 767;
      if (compact) {
        const rect = track.getBoundingClientRect();
        const dist = Math.max(1, 0.72 * Math.max(520, window.innerHeight * 0.78));
        targetP = Math.min(1, Math.max(0, -rect.top / dist));
      } else {
        const rect = track.getBoundingClientRect();
        const dist = Math.max(1, rect.height - window.innerHeight);
        targetP = Math.min(1, Math.max(0, -rect.top / dist));
      }
      progressRef.current = targetP;
    };

    const applyVars = (p: number) => {
      const compact = window.innerWidth <= 767;
      const retreat = 2.8 * smoothstep(0.38, 0.72, p);
      const framing = compact ? 0 : smoothstep(0.72, 0.96, p);
      const insetPx = 24 * framing;
      const radiusPx = 12 * framing;
      const uiScale = compact ? 1 : 16 / (16 + retreat);
      const uiFade = compact ? 1 : 1 - smoothstep(0.08, 0.28, p);
      const uiShiftY = compact ? 0 : -34 * smoothstep(0.08, 0.3, p);
      const sceneScale = compact
        ? 1
        : Math.max(
            1 - (2 * insetPx) / Math.max(window.innerWidth, 1),
            1 - (2 * insetPx) / Math.max(window.innerHeight, 1)
          );
      const scrollHintOpacity = Math.max(0, 1 - smoothstep(0.02, 0.14, p));

      frame.style.setProperty("--hero-inset", `${insetPx.toFixed(2)}px`);
      frame.style.setProperty("--hero-radius", `${radiusPx.toFixed(2)}px`);
      frame.style.setProperty("--hero-ui-scale", uiScale.toFixed(4));
      frame.style.setProperty("--hero-ui-opacity", uiFade.toFixed(3));
      frame.style.setProperty("--hero-ui-shift", `${uiShiftY.toFixed(2)}px`);
      frame.style.setProperty("--hero-scene-scale", sceneScale.toFixed(4));
      frame.style.setProperty("--hero-hint-opacity", scrollHintOpacity.toFixed(3));
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = Math.min(last ? (now - last) / 1000 : 0.016, 0.05);
      last = now;
      if (media.matches) {
        currentP = targetP;
      } else {
        currentP += (targetP - currentP) * (1 - Math.exp(-11 * dt));
        if (Math.abs(targetP - currentP) < 0.0004) currentP = targetP;
      }
      applyVars(currentP);
      if (Math.abs(targetP - currentP) > 0.0004) {
        raf = requestAnimationFrame(tick);
      }
    };

    const onScrollOrResize = () => {
      readTarget();
      if (!raf) {
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    };

    readTarget();
    applyVars(targetP);
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, []);

  return (
    <section
      ref={trackRef}
      className="hero-story"
      id="hero"
      aria-label="Introduction"
    >
      <div className="hero-pin">
        <div ref={frameRef} className="hero-frame">
          <div className="hero-scene-layer">
            <HeroCanvas progressRef={progressRef} />
            <div className="hero-scrim" aria-hidden="true" />
          </div>

          <div className="hero-ui">
            <div className="container hero-ui__grid">
              <div className="hero-intro">
                <p className="hero-meta">
                  {profile.education}, {profile.institution}
                </p>
                <h1 className="hero-headline">{profile.headline}</h1>
                <p className="hero-subheadline">
                  Backend engineering, C++ systems programming, Linux networking,
                  and algorithms.
                </p>
                <div className="hero-actions">
                  <a href="#projects" className="hero-btn hero-btn--primary">
                    <span>Explore projects</span>
                    <ArrowDown size={15} strokeWidth={1.5} />
                  </a>
                  <a href="#resume" className="hero-btn hero-btn--secondary">
                    <FileText size={15} strokeWidth={1.5} />
                    <span>View résumé</span>
                  </a>
                </div>
              </div>

              <aside className="hero-card" aria-label="Featured builds index">
                <div className="hero-card__header">
                  <span className="hero-card__title">Systems index</span>
                  <span className="hero-card__index">03 builds</span>
                </div>

                <dl className="hero-card__list">
                  {projects.map((p, idx) => (
                    <div key={p.id} className="hero-card__item">
                      <dt className="hero-card__name">
                        <span className="hero-card__num">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span>{p.name}</span>
                      </dt>
                      <dd className="hero-card__tech">
                        {p.technologies.slice(0, 2).join(" · ")}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="hero-card__ticks" aria-hidden="true">
                  {tickHeights.map((h, i) => (
                    <span
                      key={i}
                      className={`hero-card__tick ${
                        i % 6 === 3 ? "hero-card__tick--peak" : ""
                      }`}
                      style={{ height: `${Math.round(h * 100)}%` }}
                    />
                  ))}
                </div>
              </aside>
            </div>

            <div className="container hero-bottom">
              <p className="hero-note">
                Event loops, TCP sockets, and storage internals studied close to the OS.
              </p>
              <p className="hero-note hero-note--hide-sm">
                Built across C++17, Linux, TypeScript, Next.js, and Docker.
              </p>
              <p className="hero-scroll-hint" aria-hidden="true">
                Scroll to inspect
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
