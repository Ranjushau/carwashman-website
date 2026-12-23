import { Suspense } from "react";
import type { Metadata } from "next";
import { PageIntro } from "@/components/reveal-text";
import { MyServicesDashboard } from "@/components/my-services";

export const metadata: Metadata = {
  title: "My Services | CarWashMan",
  description: "View your verified CarWashMan wash count, current bookings, past history, and rate completed services.",
};

export default function MyServicesPage() {
  return (
    <section className="wrap page-top content-page narrow-main">
      <PageIntro
        title="My services."
        description="Track your current wash booking, view your past service history, and rate completed visits."
      />
      <Suspense fallback={<div className="paper-card table-empty"><p>Loading your services...</p></div>}>
        <MyServicesDashboard />
      </Suspense>
    </section>
  );
}
