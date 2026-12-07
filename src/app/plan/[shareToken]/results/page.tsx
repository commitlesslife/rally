import type { Metadata } from "next";
import { Mix } from "@/ui/screens/Mix";
import { PREVIEW_IMAGE } from "@/lib/link-preview";

// Link preview for a shared results link: generic on purpose (no picks, no names).
export const metadata: Metadata = {
  title: "Our Rally mix is ready 📼",
  description: "The shortlist nobody has to sit out. Tap to see the picks and vote.",
  openGraph: {
    title: "Our Rally mix is ready 📼",
    description: "The shortlist nobody has to sit out. Tap to see the picks and vote.",
    images: [PREVIEW_IMAGE],
  },
  twitter: { card: "summary_large_image", images: [PREVIEW_IMAGE.url] },
};

export default async function MixPage({ params }: { params: Promise<{ shareToken: string }> }) {
  const { shareToken } = await params;
  return <Mix shareToken={shareToken} />;
}
