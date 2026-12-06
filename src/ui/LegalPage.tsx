import Link from "next/link";
import { Footer, Header } from "./Chrome";

/** Shared layout for the privacy, terms and credits pages. */
export function LegalPage({
  kicker,
  title,
  updated,
  children,
}: {
  kicker: string;
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-2xl px-4 py-12">
        <p className="font-mono text-xs uppercase tracking-widest text-lime">{kicker}</p>
        <h1 className="mt-3 font-display text-4xl font-extrabold leading-tight">{title}</h1>
        <p className="mt-2 font-mono text-xs text-fog">Last updated {updated}</p>
        <div className="legal mt-10 space-y-8 text-paper/90">{children}</div>
        <p className="mt-12 text-sm text-fog">
          <Link href="/" className="underline">
            ◀◀ Back to Rally
          </Link>
        </p>
      </main>
      <Footer />
    </>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-xl font-bold text-paper">{title}</h2>
      <div className="space-y-3 leading-relaxed text-fog">{children}</div>
    </section>
  );
}
