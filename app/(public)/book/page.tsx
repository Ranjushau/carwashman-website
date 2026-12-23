import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingForm } from "@/components/booking-form";
import { PageIntro } from "@/components/reveal-text";

export const metadata: Metadata = { title: "Book a Wash Visit" };

export default function BookPage() {
  return (
    <section className="wrap page-top content-page">
      <PageIntro title="Book a wash visit" description="Choose your wash and tell us where your vehicle will be parked." />
      <Suspense fallback={<p className="subtle" role="status">Loading booking form…</p>}><BookingForm /></Suspense>
    </section>
  );
}

