import Link from "@/components/Link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PercentileKey } from "@/components/Percentile";
import { ProgramBadge } from "@/components/ui";
import { STATBOTICS_SITE } from "@/lib/statbotics-site";

export const metadata: Metadata = {
  title: "About AllianceScope, FRC and FTC",
  description: "What AllianceScope is for, how FRC and FTC work, and what OPR, EPA and Strength of Schedule mean.",
};

const link = "text-sky-300 hover:underline";

const Ext = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className={link}>
    {children}
  </a>
);

/** `id` is the link target, e.g. /about#epa. The margin keeps the heading clear of the sticky header. */
function Section({ id, title, children }: { id: string; title: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-neutral-100">{title}</h2>
      <div className="mt-1 space-y-2">{children}</div>
    </section>
  );
}

const CONTENTS = [
  ["scouty", "AllianceScope"],
  ["frc", "FRC"],
  ["ftc", "FTC"],
  ["matches", "Events"],
  ["opr", "OPR"],
  ["epa", "EPA"],
  ["which", "OPR or EPA?"],
  ["sos", "SOS"],
  ["odds", "Finish odds"],
  ["colors", "Colors"],
  ["sources", "Sources"],
];

export default function Page() {
  return (
    <article className="mx-auto max-w-2xl space-y-7 text-neutral-300">
      <header className="space-y-3">
        <h1 className="text-2xl font-bold text-neutral-50 sm:text-3xl">About AllianceScope, FRC and FTC</h1>
        <nav aria-label="On this page" className="flex flex-wrap gap-1.5 text-sm">
          {CONTENTS.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="rounded-md bg-white/5 px-2.5 py-1 hover:bg-white/10">
              {label}
            </a>
          ))}
        </nav>
      </header>

      <Section id="scouty" title="What AllianceScope is for">
        <p>
          AllianceScope puts results and stats for two robotics competitions, FRC and FTC, in one place. That information is usually spread over
          several sites, and few of them cover both programs.
        </p>
        <p>
          Use it to follow an event, look up a team, see who is strong at what, or pick alliance partners. It&apos;s free, has no accounts or
          ads, and is a community project that isn&apos;t run by <i>FIRST</i>.
        </p>
        <p>
          The site stays online with the support of <Link href="/frc/team/4270" className={link}>FRC 4270 Crusaders</Link> and their school.
          Thank you for making this possible.
        </p>
        <p>
          Press the star on a team&apos;s page to keep it on your home page under My Teams. During an event, it also shows that team&apos;s next match, when it starts and its chance to win. Times are in your own time zone. Team pages can also add the team&apos;s events to your calendar, and so can the page of any event that isn&apos;t over. Until an event&apos;s scores are in, its Preview
          tab shows how its teams have done so far this season. Before playoffs, its Alliance picks tab ranks the teams still available by what your
          team needs. Compare shows teams side by side, with every match two of them have played with or against each other. Match prediction compares any two alliances and estimates who would win. Events that aren&apos;t over have it as a tab, with each match that has no score yet. FTC events that send teams to a higher level have an Advancement tab, with each team&apos;s advancement points and who moved on.
        </p>
      </Section>

      <Section id="frc" title={<><ProgramBadge program="frc" /> <span><i>FIRST</i> Robotics Competition</span></>}>
        <p>
          FRC is the high school program (grades 9–12). Teams build large robots, most weighing over 100 pounds, to play a game that changes every
          year. The new game is revealed in January, and events run from late February or March until the championship in April.
          Offseason events in the summer and fall still play that year&apos;s game, so one in October 2026 is part of the 2025–26 season (FRC 2026).
        </p>
        <p>
          Each match has two alliances, red and blue, with <strong className="text-neutral-100">three teams</strong> on each side. Robots start
          by driving themselves (<em>auto</em>), then drivers take over (<em>teleop</em>). The last part of the match is the <em>endgame</em>.
        </p>
      </Section>

      <Section id="ftc" title={<><ProgramBadge program="ftc" /> <span><i>FIRST</i> Tech Challenge</span></>}>
        <p>
          FTC is for grades 7–12. Its robots are much smaller: they must fit in an 18-inch cube at the start of a match. The game also changes
          every year. It&apos;s revealed in September, and the season runs until the championship in April, so a season has two years in its
          name, like 2026–27.
        </p>
        <p>
          Matches are red against blue with <strong className="text-neutral-100">two teams</strong> on each side, again with an auto part and a
          teleop part.
        </p>
        <p>
          FRC and FTC number their teams separately. FRC team 100 and FTC team 100 are usually unrelated.
        </p>
      </Section>

      <Section id="matches" title="How an event works">
        <p>
          <strong className="text-neutral-100">Qualification matches</strong> come first. Partners change every match, and teams are ranked by{" "}
          <strong className="text-neutral-100">ranking points (RP)</strong>, which they earn for winning and for reaching goals set by that
          year&apos;s game.
        </p>
        <p>
          Sometimes the schedule needs a team to play one extra match so every match is full. That team is a{" "}
          <strong className="text-neutral-100">surrogate</strong>, marked with a small <span className="font-bold text-amber-300">S</span> in
          results. The match counts as usual for the other teams, but not toward the surrogate&apos;s own ranking. It does count in the season records shown on AllianceScope.
        </p>
        <p>
          Then the top teams choose partners, and those alliances stay together for the <strong className="text-neutral-100">playoffs</strong>{" "}
          until one wins the event.
        </p>
        <p>Because partners change, a team&apos;s rank depends partly on luck. OPR and EPA try to measure the team itself.</p>
      </Section>

      <Section id="race" title="FRC race to Worlds">
        <p>
          The <Link href="/worlds/race" className={link}>race to Worlds</Link> shows how close each FRC team is to a spot at the championship. Teams earn points for
          their qualification rank, alliance selection, playoffs and awards at their first two events.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong className="text-neutral-100">Regional teams:</strong> each regional in the US sends its best 3 teams by points that don&apos;t have a
            spot yet, and each one elsewhere sends 4. The other spots go to the best teams in the regional pool, a few each week after week 2.
          </li>
          <li>
            <strong className="text-neutral-100">District teams:</strong> each district has a set number of spots. The District Championship&apos;s
            winners and some of its award winners get in, and the rest go by points. Points at that championship count three times.
          </li>
          <li>
            <strong className="text-neutral-100">The line</strong> is the points of the last team that would get a spot if they were given out right now.
            It moves as teams play and as teams decline.
          </li>
          <li>
            <strong className="text-neutral-100">All FRC teams:</strong> district teams can earn far more points than regional teams, so this list goes by each
            team&apos;s place in its group divided by the spots that group has. Place 42 with 83 spots ranks about the same as place 125 with 249.
          </li>
          <li>
            A regional team that has played once gets projected points for a second event, by <i>FIRST</i>&apos;s own formula. Those are marked with ~.
          </li>
        </ul>
        <p>
          The line isn&apos;t a promise. Replaying 2026 week by week, about 9 in 10 regional teams above it after week 2 or later were invited. For
          districts it was about 8 in 10 just before their championships.
        </p>
      </Section>

      <Section id="opr" title="OPR: Offensive Power Rating">
        <p>
          OPR estimates <strong className="text-neutral-100">how many points a team adds to its alliance&apos;s score</strong> at one event.
          Only the alliance&apos;s total is recorded, so OPR looks at every qualification match together and finds the set of team numbers that
          best explains all the scores.
        </p>
        <p>
          For example, if a team&apos;s alliances keep scoring about 30 points more than their partners&apos; other matches would suggest, that
          team&apos;s OPR is about 30 higher than a typical team&apos;s.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong className="text-neutral-100">npOPR</strong> is the same thing without penalty points. AllianceScope uses it for FTC.
          </li>
          <li>
            <strong className="text-neutral-100">Auto OPR</strong> and <strong className="text-neutral-100">TeleOp OPR</strong> cover only that
            part of the match.
          </li>
          <li>
            <strong className="text-neutral-100">CCWM</strong> (calculated contribution to winning margin) is similar, but uses how much the
            alliance won or lost by.
          </li>
        </ul>
        <p>
          OPR is shaky early in an event, when there are few matches to work from. It also can&apos;t see defense, and it can be thrown off when
          a partner&apos;s robot breaks down.
        </p>
      </Section>

      <Section id="epa" title="EPA: Expected Points Added">
        <p>
          EPA also estimates <strong className="text-neutral-100">how many points a team adds to its alliance&apos;s score</strong>, but it
          follows the team through the whole season. It was created by <Ext href={STATBOTICS_SITE}>Statbotics</Ext> for FRC, where those numbers come from.
          AllianceScope works out its own for FTC, in the same spirit, from every official match on FTCScout.
        </p>
        <p>
          Each team starts the season with an estimate based on its past years. Before a match, EPA predicts the score. Afterwards, teams that
          did better than predicted go up, and teams that did worse go down. Adding up the partners&apos; EPAs gives roughly the score to
          expect from them.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong className="text-neutral-100">Auto, Teleop and Endgame EPA</strong> split the total by part of the match. The Breakdown view
            on the <Link href="/teams?program=frc&view=breakdown" className={link}>FRC team list</Link> goes further, into that year&apos;s scoring.
          </li>
          <li>
            <strong className="text-neutral-100">FTC EPA</strong> leaves out penalty points and is updated about once an hour. It&apos;s only for the
            current season. FTCScout doesn&apos;t have it, so you won&apos;t find the same number there.
          </li>
          <li>
            <strong className="text-neutral-100">Normalized EPA</strong> (FRC only) puts every season on one scale, where about 1500 is average, so you can
            compare different years&apos; games.
          </li>
          <li>
            Small negative values are normal. They mean a team scores slightly less than the model expects from a typical team, not that it
            loses points.
          </li>
        </ul>
      </Section>

      <Section id="which" title="Which one should I look at?">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong className="text-neutral-100">How good is this team right now?</strong> EPA, because it follows the whole season.
          </li>
          <li>
            <strong className="text-neutral-100">How did this team do at this event?</strong> OPR, or npOPR for FTC.
          </li>
        </ul>
        <p>
          Don&apos;t compare points between different years or between FRC and FTC, since the games score differently. Both numbers are estimates:
          they&apos;re a good place to start, but watching matches tells you things they can&apos;t.
        </p>
      </Section>

      <Section id="sos" title="SOS: Strength of Schedule">
        <p>
          SOS shows whether the qualification schedule <strong className="text-neutral-100">helped or hurt a team</strong> at one event. For each
          match, it compares how strong the opponents were with how strong the team&apos;s partners were, using EPA for FRC and npOPR for FTC.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong className="text-neutral-100">0</strong> is what a random schedule at that event would give.
          </li>
          <li>
            <strong className="text-neutral-100">+10</strong> means a harder schedule: the matches were 10 points tougher than usual for that team.
          </li>
          <li>
            <strong className="text-neutral-100">&minus;10</strong> means an easier one.
          </li>
        </ul>
        <p>
          It covers the whole schedule, including matches still to play, so it moves as ratings change. Playoffs and surrogate matches
          aren&apos;t counted. When it relies on OPR, it appears once teams have played about three matches each.
        </p>
      </Section>

      <Section id="odds" title="Finish odds">
        <p>
          Until an event&apos;s qualification matches are done, its Prediction tab shows <strong className="text-neutral-100">where each team may finish</strong>.
          AllianceScope plays the matches that are left 4,000 times in your browser. Each team&apos;s EPA sets who is likely to win and earn bonus
          ranking points. Then it counts how often each team ended up at each rank.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Results so far are kept, so the odds get sharper as the event goes on.</li>
          <li>Without a schedule, each run uses a random one. It gets more exact once the schedule is out.</li>
          <li>
            The top 8 captain a playoff alliance in FRC. In FTC it&apos;s the top 4, 6 or 8, depending on the number of teams.
          </li>
          <li>
            <strong className="text-neutral-100">Likely rank</strong> is a range a team should finish in about 8 times out of 10. On past events, it did a little more often than that.
          </li>
        </ul>
        <p>It can&apos;t know about a broken robot, a new strategy or defense, and it doesn&apos;t predict the playoffs.</p>
      </Section>

      <Section id="colors" title="What the colors mean">
        <p>
          Colored numbers show a team&apos;s <strong className="text-neutral-100">percentile</strong>: how it compares with others. At the 90th
          percentile, a team is ahead of 90% of them.
        </p>
        <PercentileKey note="colors" rp />
        <p>
          Each page says who the comparison is with. FRC team lists compare with every team that season, FTC team lists with every event result
          that season, and event rankings only with teams at that event. A number can be a different color on different pages.
        </p>
      </Section>

      <Section id="sources" title="Where the numbers come from">
        <p>
          FRC results come from <Ext href="https://frc-events.firstinspires.org">FIRST</Ext>, OPR, match videos and older seasons from{" "}
          <Ext href="https://www.thebluealliance.com">The Blue Alliance</Ext>, and EPA from{" "}
          <Ext href={STATBOTICS_SITE}>Statbotics</Ext>. FTC results come from{" "}
          <Ext href="https://ftc-events.firstinspires.org">FIRST</Ext>, and OPR and world ranks from <Ext href="https://ftcscout.org">FTCScout</Ext>.
          AllianceScope works out FTC EPA from its scores. All of the original event data is from <Ext href="https://www.firstinspires.org">FIRST</Ext>, where you can also learn how to join or start a
          team. Flag pictures are from <Ext href="https://flagcdn.com">Flagcdn</Ext>.
        </p>
        <p>
          Found a mistake? See <Link href="/privacy" className={link}>Privacy &amp; contact</Link>.
        </p>
      </Section>
    </article>
  );
}
