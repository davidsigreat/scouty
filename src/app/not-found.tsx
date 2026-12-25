import type { Metadata } from "next";
import Link from "@/components/Link";

export const metadata: Metadata = { title: "Page not found", description: "This page doesn't exist." };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-2xl font-bold">Not found</h1>
      <p className="mt-2 text-neutral-400">That team or event doesn&apos;t exist (or hasn&apos;t been published yet).</p>
      <Link href="/" className="mt-4 inline-block text-sky-300 hover:underline">
        ← Back home
      </Link>
    </div>
  );
}
