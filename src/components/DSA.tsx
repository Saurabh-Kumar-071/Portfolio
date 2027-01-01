import type { FC } from "react";
import { ArrowUpRight, Trophy } from "lucide-react";
import { competitiveProgramming } from "../data/portfolio";
import { LeetCodeIcon, CodeforcesIcon, CodeChefIcon } from "./Icons";
import "./DSA.css";

const platformIcons: Record<string, FC<{ size?: number; className?: string }>> = {
  LeetCode: LeetCodeIcon,
  Codeforces: CodeforcesIcon,
  CodeChef: CodeChefIcon,
};

export default function DSA() {
  return (
    <section className="section" id="dsa" aria-label="Competitive programming profiles">
      <div className="container">
        <div className="section-header">
          <p className="section-index">
            <span className="section-index__num">03</span>
            <span>Algorithms</span>
          </p>
          <h2 className="section-title">Competitive programming</h2>
          <p className="section-subtitle">
            Regular practice in data structures, graph algorithms, dynamic
            programming, and timed contest rounds across three judges.
          </p>
        </div>

        <div className="dsa__grid">
          {competitiveProgramming.map((cp) => {
            const Icon = platformIcons[cp.platform];
            return (
              <article key={cp.platform} className="dsa__card">
                <div className="dsa__header">
                  <span className="dsa__icon" aria-hidden="true">
                    {Icon ? <Icon size={18} /> : <Trophy size={16} strokeWidth={1.5} />}
                  </span>
                  <div className="dsa__identity">
                    <h3 className="dsa__platform">{cp.platform}</h3>
                    <span className="dsa__handle">@{cp.handle}</span>
                  </div>
                </div>

                <p className="dsa__focus">{cp.focus}</p>
                <p className="dsa__note">{cp.note}</p>

                <div className="dsa__footer">
                  <a
                    href={cp.url}
                    className="dsa__link"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Visit Saurabh's ${cp.platform} profile`}
                  >
                    <span>Open profile</span>
                    <ArrowUpRight size={15} strokeWidth={1.5} />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
