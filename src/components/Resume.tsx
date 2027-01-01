import { Download, ArrowUpRight } from "lucide-react";
import { profile } from "../data/portfolio";
import "./Resume.css";

export default function Resume() {
  const isExternalUrl =
    profile.resumePath.startsWith("http://") ||
    profile.resumePath.startsWith("https://");

  return (
    <section className="section" id="resume" aria-label="Résumé">
      <div className="container">
        <div className="section-header">
          <p className="section-index">
            <span className="section-index__num">05</span>
            <span>Résumé</span>
          </p>
          <h2 className="section-title">Curriculum vitae</h2>
        </div>

        <div className="resume__row">
          <div className="resume__info">
            <h3 className="resume__name">{profile.name}</h3>
            <p className="resume__meta">
              {profile.education}, {profile.institution} — {profile.academicStage}
            </p>
            <p className="resume__focus">
              Backend systems, low-level networking, storage internals, and algorithms.
            </p>
          </div>

          <div className="resume__actions">
            <a
              href={profile.resumePath}
              className="btn btn--primary"
              target={isExternalUrl ? "_blank" : undefined}
              rel={isExternalUrl ? "noopener noreferrer" : undefined}
              download={!isExternalUrl ? "Saurabh_Kumar_Resume.pdf" : undefined}
              aria-label="Download Saurabh Kumar's PDF résumé"
            >
              {isExternalUrl ? (
                <ArrowUpRight size={16} strokeWidth={1.5} />
              ) : (
                <Download size={16} strokeWidth={1.5} />
              )}
              <span>{isExternalUrl ? "Open résumé" : "Download PDF"}</span>
            </a>

            {!isExternalUrl && (
              <a
                href={profile.resumePath}
                className="btn btn--secondary"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open Saurabh Kumar's PDF résumé in a new tab"
              >
                <span>Preview PDF</span>
                <ArrowUpRight size={15} strokeWidth={1.5} />
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
