import type { Metadata } from "next";
import { Suspense } from "react";
import { Tracking } from "@/components/tracking";
import { PageIntro } from "@/components/reveal-text";

export const metadata: Metadata = { title: "Track Your Wash Visit" };

export default function TrackPage() {
  return (
    <section className="wrap page-top content-page narrow-main">
      <PageIntro title="Track your wash visit" description="Check your appointment, when the team is on the way and when the wash is complete." />
      <Suspense fallback={<p className="subtle" role="status">Loading tracking…</p>}><Tracking /></Suspense>
    </section>
  );
}

