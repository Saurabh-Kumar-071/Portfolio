import { useState, useEffect, useCallback } from "react";
import { Menu, X, Sun, Moon } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { navLinks, profile } from "../data/portfolio";
import "./Navbar.css";

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [overHero, setOverHero] = useState(true);
  const [activeSection, setActiveSection] = useState("");
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    const handleScroll = () => {
      const heroEl = document.getElementById("hero");
      if (heroEl) {
        const rect = heroEl.getBoundingClientRect();
        const isDesktop = window.innerWidth > 767;
        // Switch to solid bar once the framed inset begins (or hero exits on mobile)
        const insetThreshold = isDesktop ? Math.max(window.innerHeight * 0.42, 340) : 84;
        setOverHero(rect.bottom > insetThreshold);
      } else {
        setOverHero(window.scrollY < 48);
      }

      const sections = navLinks.map((l) => l.href.replace("#", ""));
      const scrollPos = window.scrollY + 140;

      for (let i = sections.length - 1; i >= 0; i--) {
        const el = document.getElementById(sections[i]);
        if (el && el.offsetTop <= scrollPos) {
          setActiveSection(sections[i]);
          return;
        }
      }
      if (window.scrollY < 200) {
        setActiveSection("");
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  const closeMenu = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu();
    };
    if (isOpen) {
      document.addEventListener("keydown", handleKey);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [isOpen, closeMenu]);

  return (
    <header className={`navbar ${overHero ? "navbar--over-hero" : "navbar--solid"}`}>
      <nav className="navbar__inner" aria-label="Main navigation">
        <a href="#hero" className="navbar__brand" aria-label={`${profile.name} — Home`}>
          <svg
            className="navbar__mark"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path d="M1 5V1H5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M11 1H15V5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M15 11V15H11" stroke="currentColor" strokeWidth="1.5" />
            <path d="M5 15H1V11" stroke="currentColor" strokeWidth="1.5" />
            <rect x="6" y="6" width="4" height="4" fill="var(--accent)" />
          </svg>
          <span>{profile.name}</span>
        </a>

        <div className="navbar__right">
          <ul className="navbar__links" role="list">
            {navLinks.map((link) => {
              const sectionId = link.href.replace("#", "");
              const isActive = activeSection === sectionId;
              return (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className={`navbar__link ${isActive ? "navbar__link--active" : ""}`}
                    aria-current={isActive ? "location" : undefined}
                  >
                    {link.label}
                  </a>
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            className="navbar__icon-btn"
            onClick={toggleTheme}
            aria-label={
              theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
            }
            title={
              theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
            }
          >
            {theme === "dark" ? (
              <Sun size={16} strokeWidth={1.5} />
            ) : (
              <Moon size={16} strokeWidth={1.5} />
            )}
          </button>

          <button
            type="button"
            className="navbar__icon-btn navbar__toggle"
            onClick={() => setIsOpen((v) => !v)}
            aria-expanded={isOpen}
            aria-controls="mobile-menu"
            aria-label={isOpen ? "Close menu" : "Open menu"}
          >
            {isOpen ? (
              <X size={18} strokeWidth={1.5} />
            ) : (
              <Menu size={18} strokeWidth={1.5} />
            )}
          </button>
        </div>
      </nav>

      <div
        id="mobile-menu"
        className={`navbar__mobile ${isOpen ? "navbar__mobile--open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
        aria-hidden={!isOpen}
      >
        <div className="navbar__mobile-backdrop" onClick={closeMenu} />
        <div className="navbar__mobile-panel">
          <ul className="navbar__mobile-links" role="list">
            {navLinks.map((link) => {
              const sectionId = link.href.replace("#", "");
              const isActive = activeSection === sectionId;
              return (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className={`navbar__mobile-link ${
                      isActive ? "navbar__mobile-link--active" : ""
                    }`}
                    onClick={closeMenu}
                  >
                    {link.label}
                  </a>
                </li>
              );
            })}
          </ul>
          <div className="navbar__mobile-footer">
            <button
              type="button"
              className="btn btn--secondary navbar__mobile-theme"
              onClick={toggleTheme}
            >
              {theme === "dark" ? (
                <Sun size={16} strokeWidth={1.5} />
              ) : (
                <Moon size={16} strokeWidth={1.5} />
              )}
              <span>{theme === "dark" ? "Light theme" : "Dark theme"}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
