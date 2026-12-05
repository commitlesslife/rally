import { Lobby } from "@/ui/screens/Lobby";

export default async function LobbyPage({ params }: { params: Promise<{ shareToken: string }> }) {
  const { shareToken } = await params;
  return <Lobby shareToken={shareToken} />;
}
