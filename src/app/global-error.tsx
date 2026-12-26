"use client";

/** Shown when the layout itself crashed. It replaces the whole document, so the site's styles aren't loaded here. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: "4rem 1rem", background: "#0b0d12", color: "#ededed", fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
        <title>Something went wrong · AllianceScope</title>
        <h1 style={{ fontSize: "1.5rem" }}>Something went wrong</h1>
        <p>AllianceScope couldn&apos;t load. It may work if you try again in a minute.</p>
        <button type="button" onClick={() => retry()} style={{ padding: "0.5rem 1rem", font: "inherit", cursor: "pointer" }}>
          Try again
        </button>
      </body>
    </html>
  );
}
