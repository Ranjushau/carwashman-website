import type { Metadata } from "next";
import { Pricing } from "@/components/pricing";
import { PageIntro } from "@/components/reveal-text";

export const metadata: Metadata = { title: "Packages & Pricing" };

export default function PricingPage() {
  return (
    <section className="wrap page-top content-page">
      <PageIntro title="Packages & pricing" description="Compare three on-site wash packages for your vehicle." />
      <Pricing />
    </section>
  );
}

