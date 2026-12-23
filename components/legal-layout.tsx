"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { PageIntro } from "@/components/reveal-text";
import { useDemoStore } from "@/lib/demo-store";

export interface LegalSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export function LegalDocument({
  title,
  description,
  updated,
  sections,
}: {
  title: string;
  description: string;
  updated: string;
  sections: LegalSection[];
}) {
  const { profile } = useDemoStore();
  return (
    <section className="wrap page-top content-page narrow-main">
      <PageIntro title={title} description={description} />
      <article className="paper-card legal-doc" data-reveal>
        <div className="legal-meta">
          <span className="studio-kicker"><ShieldCheck size={17} aria-hidden="true" /> {profile.brandName} Legal</span>
          <span className="subtle">Last updated: {updated}</span>
        </div>
        {sections.map((section) => (
          <section className="legal-section" key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map((text, index) => (
              <p key={index}>{text.replaceAll("CarWashMan", profile.brandName)}</p>
            ))}
            {section.bullets && (
              <ul>
                {section.bullets.map((bullet) => (
                  <li key={bullet}>{bullet.replaceAll("CarWashMan", profile.brandName)}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
        <section className="legal-section legal-contact-box">
          <h2>Questions about this policy?</h2>
          <p>
            Contact <strong>{profile.brandName}</strong> at <strong>{profile.email}</strong> or{" "}
            <strong>{profile.phone}</strong> ({profile.hours}), or visit our{" "}
            <Link className="text-link" href="/contact/">Contact us</Link> page.
          </p>
        </section>
        <nav className="legal-nav" aria-label="Other legal pages">
          <Link className="text-link" href="/privacy-policy/">Privacy policy</Link>
          <Link className="text-link" href="/terms-and-conditions/">Terms &amp; conditions</Link>
          <Link className="text-link" href="/refund-policy/">Refund &amp; cancellation</Link>
          <Link className="text-link" href="/disclaimer/">Disclaimer</Link>
          <Link className="text-link" href="/cookie-policy/">Cookie policy</Link>
        </nav>
      </article>
    </section>
  );
}
