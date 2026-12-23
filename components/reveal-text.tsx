import type { CSSProperties } from "react";

export function RevealText({ children }: { children: string }) {
  const words = children.trim().split(/\s+/);
  return (
    <span className="split-heading">
      {words.map((word, index) => (
        <span key={index} className="split-word-wrap">
          <span className="split-word" style={{ "--word-i": index } as CSSProperties}>
            <span>{word}</span>
          </span>
          {index < words.length - 1 ? " " : null}
        </span>
      ))}
    </span>
  );
}

export function PageIntro({ title, description }: { title: string; description: string }) {
  return (
    <div className="page-intro" data-reveal="text">
      <h1><RevealText>{title}</RevealText></h1>
      <p data-text-anim>{description}</p>
    </div>
  );
}
