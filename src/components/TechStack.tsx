import type { ReactNode } from "react";
import { techStack } from "../data/portfolio";
import {
  CppIcon,
  TsIcon,
  JsIcon,
  ReactIcon,
  NextjsIcon,
  NodeIcon,
  MongoIcon,
  LinuxIcon,
} from "./Icons";
import "./TechStack.css";

const techIcons: Record<string, ReactNode> = {
  "C++": <CppIcon size={15} />,
  TypeScript: <TsIcon size={15} />,
  JavaScript: <JsIcon size={15} />,
  React: <ReactIcon size={15} />,
  "Next.js": <NextjsIcon size={15} />,
  "Node.js": <NodeIcon size={15} />,
  MongoDB: <MongoIcon size={15} />,
  "Linux CLI": <LinuxIcon size={15} />,
};

export default function TechStack() {
  return (
    <section className="section" id="techstack" aria-label="Technical toolbox">
      <div className="container">
        <div className="section-header">
          <p className="section-index">
            <span className="section-index__num">04</span>
            <span>Tech stack</span>
          </p>
          <h2 className="section-title">Tools and fundamentals</h2>
          <p className="section-subtitle">
            Languages, Linux networking primitives, backend runtimes, and storage
            layers used across my projects and coursework.
          </p>
        </div>

        <div className="tech__grid">
          {techStack.map((category) => (
            <div key={category.category} className="tech__group">
              <div className="tech__group-header">
                <h3 className="tech__group-title">{category.category}</h3>
                <span className="tech__group-count">{category.items.length}</span>
              </div>
              <ul className="tech__items">
                {category.items.map((item) => {
                  const icon = techIcons[item];
                  return (
                    <li key={item} className="tech__item">
                      {icon && (
                        <span className="tech__item-icon" aria-hidden="true">
                          {icon}
                        </span>
                      )}
                      <span>{item}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
