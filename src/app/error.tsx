"use client";

import Link from "@/components/Link";

/** Shown in place of a page that crashed. The header and footer stay. Next.js already logs the error on the server. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  // Matches the error in Vercel's logs, for when someone reports it.
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <title>Something went wrong · AllianceScope</title>
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-neutral-400">This page couldn&apos;t load. It may work if you try again in a minute.</p>
      <div className="mt-4 flex justify-center gap-6">
        <button type="button" onClick={() => retry()} className="cursor-pointer text-sky-300 hover:underline">
          Try again
        </button>
        <Link href="/" className="text-sky-300 hover:underline">
          ← Back home
        </Link>
      </div>
      {digest && <p className="mt-6 text-xs text-neutral-500">Error code: {digest}</p>}
    </div>
  );
}
