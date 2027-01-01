import { ArrowUp, Mail } from "lucide-react";
import { GithubIcon, LinkedinIcon, LeetCodeIcon, CodeforcesIcon } from "./Icons";
import { profile, navLinks } from "../data/portfolio";
import "./Footer.css";

const currentYear = new Date().getFullYear();

export default function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="footer" role="contentinfo">
      <div className="container">
        <div className="footer__top">
          <div className="footer__brand">
            <a href="#hero" className="footer__name">
              {profile.name}
            </a>
            <p className="footer__meta">
              {profile.education}, {profile.institution}
            </p>
            <p className="footer__desc">
              Systems programming in C++, backend engineering, networking, and
              algorithmic problem solving.
            </p>
          </div>

          <div className="footer__col">
            <h4 className="footer__heading">Navigation</h4>
            <ul className="footer__list">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="footer__link">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer__col">
            <h4 className="footer__heading">Profiles</h4>
            <ul className="footer__list">
              <li>
                <a
                  href={profile.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer__social"
                >
                  <GithubIcon size={15} />
                  <span>GitHub</span>
                </a>
              </li>
              <li>
                <a
                  href={profile.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer__social"
                >
                  <LinkedinIcon size={15} />
                  <span>LinkedIn</span>
                </a>
              </li>
              <li>
                <a
                  href={profile.leetcode}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer__social"
                >
                  <LeetCodeIcon size={15} />
                  <span>LeetCode</span>
                </a>
              </li>
              <li>
                <a
                  href={profile.codeforces}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer__social"
                >
                  <CodeforcesIcon size={15} />
                  <span>Codeforces</span>
                </a>
              </li>
              <li>
                <a href={`mailto:${profile.email}`} className="footer__social">
                  <Mail size={15} strokeWidth={1.5} />
                  <span>{profile.email}</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer__bottom">
          <p className="footer__copy">
            &copy; {currentYear} {profile.name}
          </p>
          <button
            type="button"
            onClick={scrollToTop}
            className="footer__top-btn"
            aria-label="Back to top"
          >
            <span>Back to top</span>
            <ArrowUp size={14} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </footer>
  );
}
