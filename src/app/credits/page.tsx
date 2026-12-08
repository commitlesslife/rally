import type { Metadata } from "next";
import { LegalPage, Section } from "@/ui/LegalPage";

export const metadata: Metadata = { title: "Data & credits · Rally" };

const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a className="underline" href={href} rel="noopener noreferrer">
    {children}
  </a>
);

export default function CreditsPage() {
  return (
    <LegalPage kicker="The fine print / credits" title="Data & credits" updated="8 December 2026">
      <Section title="Places">
        <p>
          Map and place data © <A href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</A>,
          available under the Open Database License (ODbL). Address lookups by{" "}
          <A href="https://nominatim.org/">Nominatim</A>.
        </p>
        <p>
          Place data from the <A href="https://overturemaps.org/">Overture Maps Foundation</A>, under{" "}
          <A href="https://cdla.dev/permissive-2-0/">CDLA-Permissive-2.0</A>. Some Overture records come from other
          contributors under their own open licences.
        </p>
        <p>
          Background facts from <A href="https://www.wikidata.org/">Wikidata</A> (CC0).
        </p>
        <p>
          Opening hours, prices and fees are checked against each place&apos;s official website or the relevant
          government page. Every place shows its source and the date it was last checked.
        </p>
      </Section>

      <Section title="Events">
        <p>
          Event listings by <A href="https://allevents.in/">AllEvents</A>, used with their permission. Tickets and
          details always link to the organiser&apos;s or AllEvents&apos; own page.
        </p>
      </Section>

      <Section title="Photos">
        <p>
          Place photos come from <A href="https://commons.wikimedia.org/">Wikimedia Commons</A> under free licences
          (CC BY, CC BY-SA or public domain), resized for the web. Each photo shows its author and licence and links
          to its original page. Other place photos were shared by the venues themselves, who agreed to their use in Rally.
        </p>
      </Section>

      <Section title="Getting there">
        <p>
          Contains timetable data provided by Hyderabad Metro Rail Ltd. (HMRL) and the Telangana State Road Transport
          Corporation (TGSRTC), from their public GTFS feeds.
        </p>
      </Section>

      <Section title="Look & sound">
        <p>
          Fonts: Bricolage Grotesque, DM Sans, Space Mono and Caveat (SIL Open Font License). Icons from{" "}
          <A href="https://lucide.dev/">Lucide</A> (ISC licence).
        </p>
        <p>Music and sound effects are generated live in your browser; there are no recordings.</p>
      </Section>

      <Section title="Spotted something wrong?">
        <p>
          Use <strong className="text-paper">Report wrong info</strong> on any place. It goes straight to the review
          queue.
        </p>
      </Section>
    </LegalPage>
  );
}
