import type { Metadata } from "next";
import { LegalDocument, type LegalSection } from "@/components/legal-layout";

export const metadata: Metadata = {
  title: "Disclaimer | CarWashMan",
  description: "General service disclaimer, visual representations, and limitation of liability for CarWashMan.",
};

const sections: LegalSection[] = [
  {
    heading: "1. General information",
    paragraphs: [
      "All content, pricing estimates, equipment descriptions, and service timelines published on the CarWashMan website are provided in good faith for general informational purposes. Actual wash duration and results may vary depending on vehicle size, soil level, and parking conditions.",
    ],
  },
  {
    heading: "2. 3D previews & photography",
    paragraphs: [
      "Interactive 3D vehicle models, foam wash animations, and photography shown on CarWashMan are visual illustrations of our process and portable equipment. Specific tools, towels, or chemical formulations used during an on-site visit may vary by package and local availability.",
    ],
  },
  {
    heading: "3. Pre-existing damage & vehicle accessories",
    paragraphs: [
      "While our technicians follow careful low-splash wash techniques, CarWashMan is not responsible for pre-existing paint oxidation, peeling clear coat, loose emblems, non-factory electrical wiring, or personal belongings left inside the vehicle.",
    ],
  },
  {
    heading: "4. External links & third-party tools",
    paragraphs: [
      "Our website may contain links to third-party services or maps for convenience. CarWashMan does not control or endorse external websites and is not responsible for their content or privacy practices.",
    ],
  },
  {
    heading: "5. Local demo notice",
    paragraphs: [
      "If you are viewing this site in local preview mode, sample bookings, PIN codes, payments, and reviews operate in browser storage for demonstration purposes and do not process real financial transactions.",
    ],
  },
];

export default function DisclaimerPage() {
  return (
    <LegalDocument
      title="Disclaimer."
      description="Important notices regarding service estimates, 3D visuals, and vehicle care limitations."
      updated="December 2026"
      sections={sections}
    />
  );
}
