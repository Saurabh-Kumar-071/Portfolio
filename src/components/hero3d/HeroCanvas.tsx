import { useEffect, useRef, useState } from "react";
import { canCreateWebGLContext } from "./stage";
import type { SystemsSceneHandle } from "./systemsScene";

interface HeroCanvasProps {
  progressRef: React.MutableRefObject<number>;
}

/**
 * React lifecycle host for the Three.js systems core.
 * Provides an instant CSS studio fallback if WebGL is unavailable or lost.
 */
export default function HeroCanvas({ progressRef }: HeroCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const handleRef = useRef<SystemsSceneHandle | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!canCreateWebGLContext(canvas)) {
      setStatus("fallback");
      return;
    }

    let cancelled = false;
    let observer: ResizeObserver | null = null;
    let intersection: IntersectionObserver | null = null;
    let scrollRaf = 0;

    const pushProgress = () => {
      handleRef.current?.setProgress(progressRef.current);
      scrollRaf = 0;
    };

    const onScroll = () => {
      if (!scrollRaf) scrollRaf = requestAnimationFrame(pushProgress);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      handleRef.current?.setPointer(nx, ny);
    };

    const onPointerLeave = () => {
      handleRef.current?.setPointer(0, 0);
    };

    import("./systemsScene")
      .then(({ createSystemsScene }) =>
        createSystemsScene(
          canvas,
          () => {
            if (!cancelled) setStatus("ready");
          },
          () => {
            if (!cancelled) setStatus("fallback");
          }
        )
      )
      .then((handle) => {
        if (cancelled) {
          handle?.dispose();
          return;
        }
        if (!handle) {
          setStatus("fallback");
          return;
        }
        handleRef.current = handle;
        handle.setProgress(progressRef.current);

        observer = new ResizeObserver(() => handle.resize());
        observer.observe(canvas);

        intersection = new IntersectionObserver(
          ([entry]) => handle.setPaused(!entry.isIntersecting),
          { rootMargin: "120px" }
        );
        intersection.observe(canvas);

        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("pointermove", onPointerMove, { passive: true });
        document.addEventListener("pointerleave", onPointerLeave);
      })
      .catch(() => {
        if (!cancelled) setStatus("fallback");
      });

    return () => {
      cancelled = true;
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      observer?.disconnect();
      intersection?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
      handleRef.current?.dispose();
      handleRef.current = null;
    };
  }, [progressRef]);

  return (
    <div
      className={`hero-canvas-wrap hero-canvas-wrap--${status}`}
      aria-hidden="false"
    >
      {/* Crisp studio SVG poster shown instantaneously and if WebGL is unavailable */}
      <div className="hero-poster" aria-hidden="true">
        <svg viewBox="0 0 600 600" className="hero-poster__diagram" fill="none">
          <rect
            x="110"
            y="110"
            width="380"
            height="380"
            stroke="rgba(242,243,245,0.22)"
            strokeDasharray="6 10"
          />
          <path d="M110 142V110H142" stroke="#e8533f" strokeWidth="2" />
          <path d="M490 458V490H458" stroke="#e8533f" strokeWidth="2" />
          <circle cx="300" cy="300" r="132" stroke="rgba(182,210,224,0.4)" strokeWidth="24" />
          <circle cx="300" cy="300" r="102" stroke="rgba(242,243,245,0.25)" strokeWidth="1.5" />
          <circle cx="300" cy="300" r="82" stroke="#e8533f" strokeWidth="2" opacity="0.8" />
          <circle cx="300" cy="300" r="46" stroke="rgba(242,243,245,0.3)" strokeWidth="1.5" />
          <circle cx="300" cy="300" r="9" fill="#e8533f" />
        </svg>
      </div>

      {status !== "fallback" && (
        <canvas
          ref={canvasRef}
          className="hero-canvas"
          role="img"
          aria-label="Interactive 3D metallic systems core with flowing ceramic data packets representing an epoll TCP event loop"
        />
      )}
    </div>
  );
}
