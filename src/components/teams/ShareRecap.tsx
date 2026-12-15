"use client";

import { useState } from "react";

/** Saves the recap image or copies the page's link, which shows the image when posted. */
export function ShareRecap({ image, file }: { image: string; file: string }) {
  const [note, setNote] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setNote("Link copied.");
    } catch {
      setNote("Couldn't copy. Copy it from the address bar instead.");
    }
  };
  const button = "rounded-lg bg-white/10 px-3 py-2 text-sm hover:bg-white/15";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a href={image} download={file} className={button}>
        Save image
      </a>
      <button type="button" onClick={copy} className={button}>
        Copy link
      </button>
      <span role="status" className="text-sm text-neutral-400">
        {note || "The link shows this image when you post it in Discord or on Chief Delphi."}
      </span>
    </div>
  );
}
