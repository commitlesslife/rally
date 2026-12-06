import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Section } from "@/ui/LegalPage";

export const metadata: Metadata = { title: "Terms · Rally" };

export default function TermsPage() {
  return (
    <LegalPage kicker="The fine print / terms" title="Using Rally" updated="8 December 2026">
      <Section title="What Rally is">
        <p>
          Rally suggests outings for a group based on what everyone tells it. It doesn&apos;t sell tickets, take
          bookings or handle money. When you decide to go somewhere, you deal with that place directly.
        </p>
      </Section>

      <Section title="Check before you go">
        <p>
          We take place details (hours, prices, fees) from official websites and public sources, and show when each
          was last checked. Places change their timings and prices, and we can&apos;t guarantee every detail is
          current. Anything we haven&apos;t confirmed is labelled. Please confirm on the official page before you
          travel, especially for fees, bookings and age rules.
        </p>
        <p>Travel times are estimates, not promises.</p>
      </Section>

      <Section title="Adults only">
        <p>
          You must be 18 or older to create or join a plan. Some places also have their own age rules (for example,
          venues that serve alcohol); follow them.
        </p>
      </Section>

      <Section title="Your plan link">
        <p>
          Anyone with a plan&apos;s link can see it and add a track, so share it only with the people you&apos;re
          planning with. Keep your host key to yourself: it controls the plan.
        </p>
      </Section>

      <Section title="Be decent">
        <p>
          Don&apos;t put other people&apos;s personal details, or anything abusive or illegal, into nicknames, hints or
          reports. Don&apos;t try to break, overload or scrape the service. We may remove content or plans that break
          these rules.
        </p>
      </Section>

      <Section title="No warranty">
        <p>
          Rally is provided as it is, without guarantees. We&apos;re not responsible for what happens at the places it
          suggests, or for decisions you make based on its suggestions, to the extent the law allows.
        </p>
      </Section>

      <Section title="Changes">
        <p>
          We may update these terms and the{" "}
          <Link href="/privacy" className="underline">
            privacy page
          </Link>
          . The date at the top shows the latest version.
        </p>
      </Section>
    </LegalPage>
  );
}
