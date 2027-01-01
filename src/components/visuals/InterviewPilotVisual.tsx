import "./ProjectVisuals.css";

export default function InterviewPilotVisual() {
  return (
    <figure className="shot-frame">
      <div className="shot-frame__stage">
        <img
          src="/interviewpilot_dashboard.png"
          alt="InterviewPilot AI dashboard showing resume review, ATS readiness, and mock interview controls"
          className="shot-frame__img"
          width="1280"
          height="720"
          loading="lazy"
          decoding="async"
        />
      </div>
      <figcaption className="shot-frame__caption">
        <span className="shot-frame__host">interview-pilot-ai-five.vercel.app</span>
        <span className="shot-frame__kind">Next.js · Gemini AI · Redis</span>
      </figcaption>
    </figure>
  );
}
