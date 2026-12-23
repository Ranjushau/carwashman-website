import type { Metadata } from "next";
import { ContactForm } from "@/components/contact-form";
import { PageIntro } from "@/components/reveal-text";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Contact CarWashMan for doorstep car, bike or three-wheeler wash bookings, apartment society inquiries and support.",
};

export default function ContactPage() {
  return (
    <section className="wrap page-top content-page">
      <PageIntro
        title="Contact CarWashMan"
        description="Have a question about parking access, packages, bulk society washes or an existing booking? Send us a message."
      />
      <ContactForm />
    </section>
  );
}
