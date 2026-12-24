"use client";

import { reportHref } from "@/lib/report";

/** Opens an email about the page being viewed. The address is read on click, so pages can still be saved ahead of time. */
export function ReportLink({ contact, className }: { contact: string; className?: string }) {
  return (
    <a href={reportHref(contact)} onClick={(e) => (e.currentTarget.href = reportHref(contact, location.href))} className={className}>
      Report a problem
    </a>
  );
}
