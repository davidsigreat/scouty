import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "@/components/Link";
import { Logo } from "@/components/Logo";
import { ReportLink } from "@/components/ReportLink";
import { SearchBox } from "@/components/SearchBox";
import { movedScript } from "@/lib/moved";
import { myTeamsScript } from "@/lib/my-teams-space";
import { sharing } from "@/lib/og";
import { CONTACT_EMAIL, SITE_URL } from "@/lib/site";
import { VercelMetrics } from "@/components/VercelMetrics";
import { STATBOTICS_SITE } from "@/lib/statbotics-site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL ?? "http://localhost:3000"),
  // Each page names its own plain address as the main one, so search engines don't list the old sites or filtered copies.
  alternates: { canonical: "./" },
  ...sharing("/og/site", "AllianceScope: FRC and FTC stats in one place"),
  title: { default: "AllianceScope: FIRST Robotics stats for FRC & FTC", template: "%s · AllianceScope" },
  // Share only the site's address as the referrer, never a search query.
  referrer: "strict-origin",
  description: "Rankings, results and stats for FIRST Robotics Competition and FIRST Tech Challenge teams, in one place.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The script below adds to this tag before React starts, which it would otherwise report as a mismatch.
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `${movedScript()};${myTeamsScript()}` }} />
      </head>
      <body className="flex min-h-full flex-col">
        <header className="sticky top-0 z-10 [@media(max-height:480px)]:static border-b border-white/10 bg-[#0b0d12]/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 pointer-coarse:gap-y-0.5 pointer-coarse:pb-1 sm:flex-nowrap pointer-coarse:sm:pb-2.5">
            <Link href="/" className="flex items-center gap-1.5 text-lg font-bold tracking-tight pointer-coarse:min-h-10">
              <Logo />
              <span>
                Alliance<span className="text-sky-400">Scope</span>
              </span>
            </Link>
            <nav className="order-last flex w-full justify-between gap-x-3 whitespace-nowrap text-sm text-neutral-300 sm:order-none sm:w-auto sm:justify-start">
              {[
                ["/events", "Events"],
                ["/teams", "Teams"],
                ["/regions", "Regions"],
                ["/worlds", "Worlds"],
                ["/about", "About"],
              ].map(([href, label]) => (
                <Link key={href} href={href} className="tap hover:text-white">
                  {label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto min-w-0 max-w-xs flex-1">
              <SearchBox />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>

        <footer className="border-t border-white/10 px-4 py-6 text-center text-xs text-neutral-400">
          <p>
            <a href="https://frc-events.firstinspires.org/services/API" className="underline hover:text-neutral-200">
              Event Data provided by <i>FIRST</i>
            </a>{" "}
            ·{" "}
            <a href="https://www.thebluealliance.com" className="underline hover:text-neutral-200">
              Powered by The Blue Alliance
            </a>{" "}
            ·{" "}
            <a href="https://ftcscout.org" className="underline hover:text-neutral-200">
              FTC OPR and ranks from FTCScout
            </a>{" "}
            ·{" "}
            <a href={STATBOTICS_SITE} className="underline hover:text-neutral-200">
              FRC EPA from Statbotics
            </a>
          </p>
          <p className="mx-auto mt-2 max-w-3xl">
            AllianceScope is a free community project. <i>FIRST</i>®, <i>FIRST</i>® Robotics Competition, FRC®, <i>FIRST</i>® Tech Challenge and FTC®
            are registered trademarks of <i>FIRST</i>® (
            <a href="https://www.firstinspires.org" className="underline hover:text-neutral-200">
              www.firstinspires.org
            </a>
            ) which is not overseeing, involved with, or responsible for this activity, product, or service.
          </p>
          <p className="mt-2">
            Supported by{" "}
            <Link href="/frc/team/4270" className="underline hover:text-neutral-200">
              FRC 4270 Crusaders
            </Link>
          </p>
          <p className="mt-2">
            <Link href="/about" className="underline hover:text-neutral-200">
              About AllianceScope, FRC and FTC
            </Link>{" "}
            ·{" "}
            <Link href="/developers" className="underline hover:text-neutral-200">
              API
            </Link>{" "}
            ·{" "}
            <Link href="/privacy" className="underline hover:text-neutral-200">
              Privacy &amp; contact
            </Link>
            {CONTACT_EMAIL && (
              <>
                {" "}
                · <ReportLink contact={CONTACT_EMAIL} className="underline hover:text-neutral-200" />
              </>
            )}
          </p>
        </footer>
        <VercelMetrics />
      </body>
    </html>
  );
}
