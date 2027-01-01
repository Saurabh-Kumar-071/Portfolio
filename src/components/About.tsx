import { profile } from "../data/portfolio";
import "./About.css";

export default function About() {
  return (
    <section className="section" id="about" aria-label="About Saurabh Kumar">
      <div className="container">
        <div className="section-header">
          <p className="section-index">
            <span className="section-index__num">01</span>
            <span>About</span>
          </p>
          <h2 className="section-title">How I approach engineering</h2>
        </div>

        <div className="about__grid">
          <figure className="about__portrait">
            <div className="about__portrait-frame">
              <img
                src="/portfolio_photo.jpeg"
                alt={`Portrait of ${profile.name}`}
                className="about__portrait-img"
                width="360"
                height="480"
                loading="lazy"
                decoding="async"
              />
            </div>
            <figcaption className="about__caption">
              <span className="about__caption-name">{profile.name}</span>
              <span className="about__caption-meta">
                {profile.institution}, Patna
              </span>
            </figcaption>
          </figure>

          <div className="about__body">
            <div className="about__prose">
              {profile.bio.map((paragraph, i) => (
                <p key={i} className="about__paragraph">
                  {paragraph}
                </p>
              ))}
            </div>

            <dl className="about__facts">
              <div className="about__fact">
                <dt className="about__fact-label">Education</dt>
                <dd className="about__fact-value">{profile.education}</dd>
              </div>
              <div className="about__fact">
                <dt className="about__fact-label">Institution</dt>
                <dd className="about__fact-value">{profile.institution}</dd>
              </div>
              <div className="about__fact">
                <dt className="about__fact-label">Stage</dt>
                <dd className="about__fact-value">{profile.academicStage}</dd>
              </div>
              <div className="about__fact">
                <dt className="about__fact-label">Focus</dt>
                <dd className="about__fact-value">
                  Backend systems, concurrency, networking, algorithms
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
