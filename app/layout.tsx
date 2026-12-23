import type { Metadata, Viewport } from "next";
import { Ambient3D } from "@/components/ambient-3d";
import { SiteMotion } from "@/components/site-motion";
import { WaterCursor } from "@/components/water-cursor";
import "./theme.css";
import "./styles.css";
import "./studio.css";
import "./motion.css";
import "./responsive.css";

export const metadata: Metadata = {
  title: { default: "CarWashMan | Doorstep Vehicle Wash Where You Park", template: "%s | CarWashMan" },
  description: "Book an on-site wash with CarWashMan for your car, bike or three-wheeler. Compare packages, check your PIN code and track the team's visit.",
  applicationName: "CarWashMan",
  icons: { icon: "/icon.png" },
  manifest: "/site.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f8fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0d12" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head><script src="/theme-init.js" /></head>
      <body>
        <div className="site-atmosphere" aria-hidden="true" />
        <Ambient3D />
        {children}
        <SiteMotion />
        <WaterCursor />
      </body>
    </html>
  );
}
