import type { Metadata } from "next";
import { PREVIEW_IMAGE } from "@/lib/link-preview";

// What WhatsApp / iMessage show when the invite link is pasted. Deliberately
// generic: the link preview must not leak anyone's picks. Setting openGraph
// here replaces the parent's, so the image has to be listed again.
export const metadata: Metadata = {
  title: "You're invited to a Rally mix 📼",
  description: "Add your track: pick what you're into in 30 seconds. No account needed.",
  openGraph: {
    title: "You're invited to a Rally mix 📼",
    description: "Add your track: pick what you're into in 30 seconds. No account needed.",
    images: [PREVIEW_IMAGE],
  },
  twitter: { card: "summary_large_image", images: [PREVIEW_IMAGE.url] },
};

export default function PlanLayout({ children }: { children: React.ReactNode }) {
  return children;
}
