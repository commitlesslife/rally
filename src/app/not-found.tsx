import Link from "next/link";
import { Cassette } from "@/ui/Cassette";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-4 text-center">
      <div className="w-64 -rotate-6">
        <Cassette label="wrong side" sublabel="404" spinning={false} tone="violet" className="w-full" />
      </div>
      <h1 className="mt-8 text-4xl font-extrabold">Wrong side of the tape.</h1>
      <p className="mt-3 text-fog">This page doesn&apos;t exist (or it expired).</p>
      <Link href="/" className="deck-key mt-8 inline-flex min-h-12 items-center rounded-2xl bg-magenta px-5 font-display font-bold text-night">
        ◀◀ Rewind to home
      </Link>
    </main>
  );
}
