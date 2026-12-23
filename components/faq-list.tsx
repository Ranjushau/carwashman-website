import { ChevronDown } from "lucide-react";

export function FaqList({ items }: { items: { question: string; answer: string }[] }) {
  return (
    <div className="faq-list" data-stagger>
      {items.map((item) => (
        <details key={item.question}>
          <summary>{item.question}<ChevronDown size={19} aria-hidden="true" /></summary>
          <p>{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

