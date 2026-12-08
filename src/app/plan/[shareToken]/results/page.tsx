import type { Metadata } from "next";
import { Mix } from "@/ui/screens/Mix";
import { PREVIEW_IMAGE } from "@/lib/link-preview";
import { getPlanPicks } from "@/data/plan-picks";

const TITLE = "Our Rally mix is ready 📼";
const GENERIC = "The shortlist nobody has to sit out. Tap to see the picks and vote.";

/**
 * Link preview for a shared results link: the group's top pick (photo + name),
 * never anyone's name. Falls back to the generic Rally card if the plan is gone.
 */
export async function generateMetadata({ params }: { params: Promise<{ shareToken: string }> }): Promise<Metadata> {
  const { shareToken } = await params;
  let description = GENERIC;
  let image: { url: string; width: number; height: number; alt: string; type?: string } = PREVIEW_IMAGE;
  try {
    const picks = await getPlanPicks(shareToken);
    if (picks?.top) {
      const more = picks.rest.length;
      description = `Top pick: ${picks.top.activity.title}${more > 0 ? ` + ${more} more` : ""}. Tap to see the picks and vote.`;
      // ?v changes when people join, so chat apps fetch a fresh picture.
      image = {
        url: `/api/plans/${shareToken}/preview?v=${picks.participantCount}`,
        width: 1200,
        height: 630,
        alt: `Top pick: ${picks.top.activity.title}`,
        type: "image/jpeg",
      };
    }
  } catch {
    // Database hiccup: keep the generic preview rather than failing the page.
  }
  return {
    title: TITLE,
    description,
    openGraph: { title: TITLE, description, images: [image] },
    twitter: { card: "summary_large_image", images: [image.url] },
  };
}

export default async function MixPage({ params }: { params: Promise<{ shareToken: string }> }) {
  const { shareToken } = await params;
  return <Mix shareToken={shareToken} />;
}
