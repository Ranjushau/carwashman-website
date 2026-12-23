import type { Metadata } from "next";
import { AreaList, PinChecker } from "@/components/catalog-ui";
import { PageIntro } from "@/components/reveal-text";

export const metadata: Metadata = { title: "Service Areas" };

export default function AreasPage() {
  return (
    <section className="wrap page-top content-page narrow-main">
      <PageIntro title="Service areas" description="Check the PIN code where your vehicle is parked. This preview uses sample Kolkata neighbourhoods." />
      <div className="paper-card area-check" data-reveal><PinChecker /></div>
      <h2 className="small-heading">Preview neighbourhoods</h2>
      <AreaList />
    </section>
  );
}

