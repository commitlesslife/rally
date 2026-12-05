import type { Metadata } from "next";

// What WhatsApp / iMessage show when the invite link is pasted. Deliberately
// generic: the link preview must not leak anyone's picks.
export const metadata: Metadata = {
  title: "You're invited to a Rally mix 📼",
  description: "Add your track: pick what you're into in 30 seconds. No account needed.",
  openGraph: {
    title: "You're invited to a Rally mix 📼",
    description: "Add your track: pick what you're into in 30 seconds. No account needed.",
  },
};

export default function PlanLayout({ children }: { children: React.ReactNode }) {
  return children;
}
