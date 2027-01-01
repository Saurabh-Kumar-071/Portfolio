import type { FC } from "react";
import { ArrowUpRight } from "lucide-react";
import { GithubIcon } from "./Icons";
import { projects } from "../data/portfolio";
import InterviewPilotVisual from "./visuals/InterviewPilotVisual";
import MiniRedisVisual from "./visuals/MiniRedisVisual";
import DSASagaVisual from "./visuals/DSASagaVisual";
import "./Projects.css";

const projectVisuals: Record<string, FC> = {
  interviewpilot: InterviewPilotVisual,
  miniredis: MiniRedisVisual,
  dsasaga: DSASagaVisual,
};

export default function Projects() {
  return (
    <section className="section" id="projects" aria-label="Featured engineering projects">
      <div className="container">
        <div className="section-header">
          <p className="section-index">
            <span className="section-index__num">02</span>
            <span>Selected projects</span>
          </p>
          <h2 className="section-title">What I have built</h2>
          <p className="section-subtitle">
            Systems software and full-stack platforms covering C++ event loops,
            AI-assisted interview workflows, and containerized code execution.
          </p>
        </div>

        <div className="projects__list">
          {projects.map((project, index) => {
            const Visual = projectVisuals[project.id];
            const statusIsLive = project.status.toLowerCase().includes("live");
            return (
              <article key={project.id} className="project-row">
                <div className="project-row__visual">
                  {Visual && <Visual />}
                </div>

                <div className="project-row__content">
                  <div className="project-row__meta">
                    <span className="project-row__num">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span
                      className={`project-row__status ${
                        statusIsLive ? "project-row__status--live" : ""
                      }`}
                    >
                      {project.status}
                    </span>
                  </div>

                  <div className="project-row__heading">
                    <h3 className="project-row__name">{project.name}</h3>
                    <p className="project-row__tagline">{project.tagline}</p>
                  </div>

                  <p className="project-row__description">{project.description}</p>

                  <ul className="project-row__tags" aria-label="Technologies used">
                    {project.technologies.map((tech) => (
                      <li key={tech} className="tag">
                        {tech}
                      </li>
                    ))}
                  </ul>

                  <div className="project-row__actions">
                    <a
                      href={project.repoUrl}
                      className="btn btn--primary"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`View ${project.name} source on GitHub`}
                    >
                      <GithubIcon size={16} />
                      <span>Source code</span>
                    </a>

                    {project.demoUrl ? (
                      <a
                        href={project.demoUrl}
                        className="btn btn--secondary"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${project.name} live deployment`}
                      >
                        <span>Live deployment</span>
                        <ArrowUpRight size={15} strokeWidth={1.5} />
                      </a>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
