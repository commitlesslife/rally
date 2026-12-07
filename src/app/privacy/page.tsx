import type { Metadata } from "next";
import { LegalPage, Section } from "@/ui/LegalPage";

export const metadata: Metadata = { title: "Privacy · Rally" };

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export default function PrivacyPage() {
  return (
    <LegalPage kicker="The fine print / privacy" title="What Rally keeps, and for how long" updated="8 December 2026">
      <Section title="The short version">
        <p>
          Rally has no accounts and no ads. It keeps only what a plan needs to work, and deletes the plan on its own
          after the outing. We don&apos;t sell or share your data, and we don&apos;t run analytics or tracking cookies.
        </p>
      </Section>

      <Section title="What we store">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="text-paper">The plan:</strong> the starting area you pick (a neighbourhood or landmark,
            never your exact location), the date and time, how long you have, the group size, budget, Broke Mode and
            travel settings.
          </li>
          <li>
            <strong className="text-paper">Each person&apos;s track:</strong> the nickname they choose, their mood,
            interests, must-haves, things to avoid, and an optional short hint. Use a nickname, not your full name.
          </li>
          <li>
            <strong className="text-paper">Votes</strong> on suggestions (like / pass / not for us).
          </li>
          <li>
            <strong className="text-paper">Private links:</strong> the plan link, the host key and each person&apos;s
            key are random codes. We store only a scrambled (SHA-256 hashed) version, so the codes can&apos;t be read
            back from our database. Your device keeps its own keys in its browser storage so you can come back.
          </li>
          <li>
            <strong className="text-paper">Abuse protection:</strong> to stop spam, we count requests per network
            address (IP) for short windows. These counters are deleted after about a day.
          </li>
          <li>
            <strong className="text-paper">&ldquo;Report wrong info&rdquo;:</strong> which place and field you flagged,
            plus any note you write. Reports are about places, not people, so please don&apos;t include personal details.
          </li>
        </ul>
      </Section>

      <Section title="When it's deleted">
        <p>
          A plan, everyone&apos;s tracks and the votes are deleted automatically <strong className="text-paper">24 hours
          after the outing, or 7 days after the plan was made</strong>, whichever comes first. A cleanup job runs every
          day. The host can delete a plan sooner, and anyone can remove their own track at any time.
        </p>
      </Section>

      <Section title="Who handles it">
        <p>
          Rally runs on Vercel (hosting) and Supabase (database), both in the Mumbai region. Like any website host,
          Vercel keeps short-lived technical logs (such as IP addresses) to run and protect the service. They process
          data for us and don&apos;t get to use it for anything else.
        </p>
        <p>
          If something crashes, Rally may send a technical error report to Sentry (an error-monitoring service) so we
          can fix it: what broke, on which kind of page, and the browser type. Before a report leaves Rally we strip
          out plan links and keys, request headers, cookies and anything you typed, and we don&apos;t attach your IP
          address. Reports aren&apos;t used for analytics or advertising.
        </p>
      </Section>

      <Section title="Adults only">
        <p>Rally is for people aged 18 and over. Everyone confirms this before creating or joining a plan.</p>
      </Section>

      <Section title="Your choices">
        <p>
          You can edit or remove your track from the plan page, and the host can delete the whole plan. To ask about
          your data or to have something removed sooner,{" "}
          {CONTACT ? (
            <>
              email <a className="underline" href={`mailto:${CONTACT}`}>{CONTACT}</a>.
            </>
          ) : (
            <>
              contact us through{" "}
              <a className="underline" href="https://github.com/sunildehru/rally">
                Rally&apos;s GitHub page
              </a>
              .
            </>
          )}
        </p>
      </Section>
    </LegalPage>
  );
}
