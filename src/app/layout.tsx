import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Caveat, DM_Sans, Space_Mono } from "next/font/google";
import { Providers } from "@/ui/Providers";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["500", "700", "800"],
  variable: "--font-bricolage",
  display: "swap",
});
const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-dm-sans", display: "swap" });
const spaceMono = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-space-mono", display: "swap" });
const caveat = Caveat({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-caveat", display: "swap" });

// Absolute base for link-preview image URLs (WhatsApp needs full URLs).
// NEXT_PUBLIC_SITE_URL wins (e.g. a custom domain); on Vercel, the production
// domain is provided automatically; locally, localhost.
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
  `http://localhost:${process.env.PORT ?? 3000}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Rally · press record on tonight",
  description:
    "Make a mixtape of plans with your friends. Everyone adds what they're into; Rally finds Hyderabad plans nobody has to sit out.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#15111e",
};

// Render per request so Next can stamp each page's scripts with the CSP nonce
// set in src/middleware.ts (prerendered pages would carry no nonce and break).
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${bricolage.variable} ${dmSans.variable} ${spaceMono.variable} ${caveat.variable}`}>
      <body className="grain min-h-screen">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
