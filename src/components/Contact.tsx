import { useState } from "react";
import type { ReactNode, MouseEvent } from "react";
import { Mail, Check, Copy, ArrowUpRight } from "lucide-react";
import { GithubIcon, LinkedinIcon } from "./Icons";
import { profile } from "../data/portfolio";
import "./Contact.css";

interface ContactItem {
  id: string;
  label: string;
  title: string;
  value: string;
  description: string;
  href: string;
  actionText: string;
  icon: ReactNode;
  isEmail?: boolean;
}

export default function Contact() {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard.writeText(profile.email);
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  const contactItems: ContactItem[] = [
    {
      id: "email",
      label: "Direct inquiries",
      title: "Email",
      value: profile.email,
      description:
        "Fastest way to reach me regarding software engineering internships and collaborations.",
      href: `mailto:${profile.email}`,
      actionText: "Send email",
      icon: <Mail size={18} strokeWidth={1.5} />,
      isEmail: true,
    },
    {
      id: "github",
      label: "Source code",
      title: "GitHub",
      value: "@Saurabh-Kumar-071",
      description:
        "Repositories, systems experiments, and commit history across C++, TypeScript, and Node.",
      href: profile.github,
      actionText: "View repositories",
      icon: <GithubIcon size={18} />,
    },
    {
      id: "linkedin",
      label: "Network",
      title: "LinkedIn",
      value: "saurabh-kumar-254a50326",
      description: "Background details, academic updates, and direct messaging.",
      href: profile.linkedin,
      actionText: "Connect",
      icon: <LinkedinIcon size={18} />,
    },
  ];

  return (
    <section className="section" id="contact" aria-label="Contact">
      <div className="container">
        <div className="section-header">
          <p className="section-index">
            <span className="section-index__num">06</span>
            <span>Contact</span>
          </p>
          <h2 className="section-title">Get in touch</h2>
          <p className="section-subtitle">
            Open to software engineering internships, systems projects, and
            technical discussions.
          </p>
        </div>

        <div className="contact__grid">
          {contactItems.map((item) => (
            <article key={item.id} className="contact-card">
              <div className="contact-card__top">
                <span className="contact-card__icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="contact-card__label">{item.label}</span>
              </div>

              <div className="contact-card__body">
                <h3 className="contact-card__title">{item.title}</h3>
                <span className="contact-card__value" title={item.value}>
                  {item.value}
                </span>
                <p className="contact-card__description">{item.description}</p>
              </div>

              <div className="contact-card__footer">
                <a
                  href={item.href}
                  target={item.isEmail ? undefined : "_blank"}
                  rel={item.isEmail ? undefined : "noopener noreferrer"}
                  className="contact-card__link"
                  aria-label={`${item.actionText} via ${item.title}`}
                >
                  <span>{item.actionText}</span>
                  <ArrowUpRight size={15} strokeWidth={1.5} />
                </a>

                {item.isEmail && (
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className={`contact-card__copy ${
                      copied ? "contact-card__copy--copied" : ""
                    }`}
                    aria-label="Copy email address"
                  >
                    {copied ? (
                      <>
                        <Check size={14} strokeWidth={1.5} />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} strokeWidth={1.5} />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
