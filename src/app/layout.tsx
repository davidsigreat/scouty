import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { SearchBox } from "@/components/SearchBox";
import { STATBOTICS_SITE } from "@/lib/statbotics-site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Scouty — FRC & FTC stats", template: "%s · Scouty" },
  description: "Rankings, results and stats for FIRST Robotics Competition and FIRST Tech Challenge teams, in one place.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="sticky top-0 z-10 border-b border-white/10 bg-[#0b0d12]/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-2.5">
            <Link href="/" className="text-lg font-bold tracking-tight">
              Scout<span className="text-sky-400">y</span>
            </Link>
            <nav className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-neutral-300">
              <Link href="/frc/events" className="hover:text-white">
                FRC events
              </Link>
              <Link href="/frc/teams" className="hover:text-white">
                FRC teams
              </Link>
              <Link href="/ftc/events" className="hover:text-white">
                FTC events
              </Link>
              <Link href="/ftc/teams" className="hover:text-white">
                FTC teams
              </Link>
            </nav>
            <div className="ml-auto w-full max-w-xs">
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
              FTC data from FTCScout
            </a>{" "}
            ·{" "}
            <a href={STATBOTICS_SITE} className="underline hover:text-neutral-200">
              EPA from Statbotics
            </a>
          </p>
          <p className="mx-auto mt-2 max-w-3xl">
            Scouty is a free community project. <i>FIRST</i>®, <i>FIRST</i>® Robotics Competition, FRC®, <i>FIRST</i>® Tech Challenge and FTC®
            are registered trademarks of <i>FIRST</i>® (
            <a href="https://www.firstinspires.org" className="underline hover:text-neutral-200">
              www.firstinspires.org
            </a>
            ) which is not overseeing, involved with, or responsible for this activity, product, or service.
          </p>
          <p className="mt-2">
            <Link href="/privacy" className="underline hover:text-neutral-200">
              Privacy &amp; contact
            </Link>
          </p>
        </footer>
      </body>
    </html>
  );
}
