import type { Metadata } from "next";
import Link from "next/link";
import { FaqList } from "@/components/faq-list";
import { PageIntro } from "@/components/reveal-text";
import { faqs } from "@/lib/catalog";

export const metadata: Metadata = { title: "Booking Help & Support" };

export default function HelpPage() {
  return (
    <section className="wrap page-top content-page narrow-main">
      <PageIntro title="Booking help" description="Find answers about parking access, wash rates and appointment windows." />
      <FaqList items={faqs} />

      <div className="paper-card need-help-card" data-reveal>
        <div>
          <span className="studio-kicker">Still need help?</span>
          <h2>Didn&apos;t find the solution to your problem?</h2>
          <p className="subtle">
            If your issue isn&apos;t listed above — like payment queries, booking changes, area availability, or wash quality support — reach out to our team directly on the Contact Us page.
          </p>
        </div>
        <div className="need-help-actions">
          <Link className="button button-dark" href="/contact/">Contact Us Directly</Link>
          <Link className="button button-outline" href="/book/">Book a wash</Link>
          <Link className="button button-outline" href="/track/">Track visit</Link>
        </div>
      </div>
    </section>
  );
}
