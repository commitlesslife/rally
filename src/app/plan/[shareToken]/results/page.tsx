import { Mix } from "@/ui/screens/Mix";

export default async function MixPage({ params }: { params: Promise<{ shareToken: string }> }) {
  const { shareToken } = await params;
  return <Mix shareToken={shareToken} />;
}
