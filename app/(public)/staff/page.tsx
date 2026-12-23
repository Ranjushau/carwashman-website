import type { Metadata } from "next";
import { PageIntro } from "@/components/reveal-text";
import { StaffCollectionPortal } from "@/components/staff-portal";

export const metadata: Metadata = {
  title: "Service Man Portal | CarWashMan",
  description: "Technician portal to collect Cash on Service payments and update Offline Cash Receipts to Paid.",
};

export default function StaffPortalPage() {
  return (
    <section className="wrap page-top content-page narrow-main">
      <PageIntro
        title="Service Man Portal."
        description="Collect cash on service directly from customers and mark their Offline Cash Receipt as Paid."
      />
      <StaffCollectionPortal />
    </section>
  );
}
