import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy & contact",
  description: "What AllianceScope stores, which services it uses, and how to ask for a correction or removal.",
};

const link = "text-sky-300 hover:underline";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-neutral-100">{title}</h2>
      <div className="mt-1 space-y-2">{children}</div>
    </section>
  );
}

const Ext = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className={link}>
    {children}
  </a>
);

export default function Page() {
  return (
    <article className="mx-auto max-w-2xl space-y-6 text-neutral-300">
      <header>
        <h1 className="text-2xl font-bold text-neutral-50 sm:text-3xl">Privacy &amp; contact</h1>
        <p className="mt-1 text-sm text-neutral-500">Last updated December 19, 2026</p>
      </header>

      <Section title="The short version">
        <p>
          AllianceScope has no accounts or ads, and sets no cookies of its own. It counts visits and measures page speed without identifying you. It
          doesn&apos;t ask for or sell personal information.
        </p>
      </Section>

      <Section title="What's stored in your browser">
        <p>
          If you choose which columns to show in a team list, that choice is saved in your browser so it&apos;s there next time. It stays on
          your device, and clearing your browser&apos;s site data removes it.
        </p>
        <p>
          Teams you star for My Teams are saved the same way. To show their latest results, your browser asks our server for those team
          numbers, but we don&apos;t keep a list of who starred what. Your stars don&apos;t carry over to other browsers or devices.
          The teams you mark on an event&apos;s Alliance picks tab are also saved only in your browser and are never sent to us.
        </p>
        <p>
          AllianceScope used to be at alliance-scope.vercel.app, and before that at scouty-omega.vercel.app. The first time you open an old
          address, your browser copies these saved choices to alliancescope.app. The copy happens inside your browser, and our server never receives it.
        </p>
      </Section>

      <Section title="Visit counts and page speed">
        <p>
          We use Vercel Web Analytics and Speed Insights to see which pages are used and how fast they load. They record the page address, the
          site you came from, your approximate location (country, region and city), your browser, device type and operating system, connection
          speed, and load times. What you type in search is removed before anything is sent.
        </p>
        <p>
          They don&apos;t use third-party cookies, and Vercel says the data isn&apos;t tied to you or your IP address. To count visitors,
          Vercel creates a temporary code from your request and discards it after 24 hours. Details:{" "}
          <Ext href="https://vercel.com/docs/analytics/privacy-policy">Web Analytics</Ext>,{" "}
          <Ext href="https://vercel.com/docs/speed-insights/privacy-policy">Speed Insights</Ext>.
        </p>
      </Section>

      <Section title="Services that see your visit">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <b>Vercel</b> hosts AllianceScope. Like any web host, it processes technical details such as your IP address, browser type and the pages
            requested. See <Ext href="https://vercel.com/legal/privacy-policy">Vercel&apos;s privacy policy</Ext>.
          </li>
          <li>
            <b>YouTube</b> videos are embedded on some match pages, using YouTube&apos;s privacy-enhanced mode. Your browser contacts YouTube
            when one of those pages loads. See <Ext href="https://policies.google.com/privacy">Google&apos;s privacy policy</Ext>.
          </li>
          <li>
            <b>FTCScout</b> hosts most FTC team logos, so your browser loads them from its servers (logos that teams emailed to us are
            hosted here). See{" "}
            <Ext href="https://ftcscout.org/privacy">FTCScout&apos;s privacy policy</Ext>.
          </li>
        </ul>
        <p>
          If you search for something, the words you type may be sent from our server to FTCScout to find matching teams, without your IP
          address.
        </p>
      </Section>

      <Section title="Names of people">
        <p>
          AllianceScope is about teams. Event and award data comes from public sources, and some awards go to individuals. We show names only for
          mentor and volunteer awards. For student awards, such as the <i>FIRST</i> Leadership Award and Dean&apos;s List, we show only the
          team.
        </p>
      </Section>

      <Section title="Corrections, removals and questions">
        {CONTACT_EMAIL ? (
          <p>
            Email{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className={link}>
              {CONTACT_EMAIL}
            </a>
            . If your name, your child&apos;s name or a team&apos;s logo appears here and you&apos;d like it removed, include a link to the
            page.
          </p>
        ) : (
          <p>A contact address hasn&apos;t been set up yet.</p>
        )}
        <p>
          Scores and team details come from <Ext href="https://www.thebluealliance.com">The Blue Alliance</Ext>,{" "}
          <Ext href="https://ftcscout.org">FTCScout</Ext>, Statbotics and <i>FIRST</i>. If a result is wrong there too, it needs to be corrected at the
          source.
        </p>
      </Section>
    </article>
  );
}
