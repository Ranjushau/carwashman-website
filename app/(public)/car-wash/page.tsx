import type { Metadata } from "next";
import Link from "next/link";
import { CarFront } from "lucide-react";
import { Pricing } from "@/components/pricing";
import { RevealText } from "@/components/reveal-text";
import { visitSteps } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Doorstep Vehicle Wash",
  description: "Compare on-site exterior wash, inside and out cleaning and deep detailing for bikes, autos and cars.",
};

export default function CarWashPage() {
  return (
    <>
      <section className="wrap page-top">
        <div className="subhero">
          <div className="subhero-copy" data-reveal="text">
            <span className="subhero-label"><CarFront size={20} aria-hidden="true" /> Doorstep vehicle wash</span>
            <h1><RevealText>Fresh inside and out, where you park.</RevealText></h1>
            <p>Choose the right level of care for your bike, three-wheeler or car. The team cleans it on site at the parking address you book.</p>
            <div className="subhero-buttons">
              <Link className="button button-lime" href="/book/">Book a wash</Link>
              <Link className="button button-outline" href="/areas/">Check your area</Link>
            </div>
          </div>
          <img data-photo-reveal src="/images/work-car.webp" alt="A technician hand washing a car bonnet" width={1660} height={934} fetchPriority="high" />
        </div>
      </section>
      <section className="wrap section">
        <div className="section-head" data-reveal="text"><div><h2><RevealText>Compare three wash packages</RevealText></h2><p>Pick your vehicle to see the exact inclusions and sample estimate.</p></div></div>
        <Pricing />
      </section>
      <section className="wrap section process-section">
        <div className="section-head" data-reveal="text"><div><h2><RevealText>How an on-site visit works</RevealText></h2></div></div>
        <div className="process-grid wash-process-grid" data-stagger>
          {visitSteps.map((step) => <article key={step.title}><h3>{step.title}</h3><p>{step.body}</p></article>)}
        </div>
      </section>
      <section className="wrap service-detail-cta" data-reveal data-pointer-surface="tilt3d"><div><h2>Ready to book your parking spot?</h2><p>Check the PIN code and choose a time window.</p></div><Link href="/book/" className="button button-dark">Book a wash</Link></section>
    </>
  );
}
