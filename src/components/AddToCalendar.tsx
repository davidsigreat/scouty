import { useId } from "react";
import { calendarPath, googleEventLink, googleSubscribeLink, subscribeLink, type CalendarEvent } from "@/lib/calendar";
import { NEW_ORIGIN } from "@/lib/moved";
import { SITE_URL } from "@/lib/site";

const option = "block rounded-lg bg-white/10 px-3 py-2.5 text-center text-sm font-medium text-neutral-100 hover:bg-white/15";

/** Opens a small window over the page. The browser does the opening and closing, so it needs no script. */
function Dialog({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <>
      <button type="button" popoverTarget={id} className="tap cursor-pointer text-sky-300 hover:underline">
        {title}
      </button>
      <div
        id={id}
        popover="auto"
        role="dialog"
        aria-label={title}
        className="m-auto w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-white/15 bg-[#14171f] p-4 text-left text-neutral-200 shadow-2xl backdrop:bg-black/60"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="font-semibold text-neutral-100">{title}</p>
          <button type="button" popoverTarget={id} popoverTargetAction="hide" className="tap cursor-pointer text-sm text-neutral-400 hover:text-neutral-200">
            Close
          </button>
        </div>
        <div className="space-y-2">{children}</div>
        <p className="mt-3 text-xs text-neutral-400">{note}</p>
      </div>
    </>
  );
}

/** Saves one event. */
export function AddEventToCalendar({ event }: { event: CalendarEvent }) {
  return (
    <Dialog title="Add to calendar" note="Saved as all-day, since start times aren't always published. If the dates change, a saved copy doesn't.">
      <a href={googleEventLink(SITE_URL ?? NEW_ORIGIN, event)} target="_blank" rel="noreferrer" className={option}>
        Google Calendar ↗
      </a>
      <a href={calendarPath(event.path)} rel="nofollow" className={option}>
        Apple, Outlook or other
      </a>
    </Dialog>
  );
}

/** Follows a team's events, so new ones show up by themselves. `page` is the team's page. */
export function FollowTeamCalendar({ page }: { page: string }) {
  const site = SITE_URL ?? NEW_ORIGIN;
  return (
    <Dialog
      title="Add events to calendar"
      note="New events and date changes show up on their own, usually within a day. Google only lets you add this from a computer; after that it's on your phone too."
    >
      <a href={googleSubscribeLink(site, page)} target="_blank" rel="noreferrer nofollow" className={option}>
        Google Calendar ↗
      </a>
      <a href={subscribeLink(site, page)} rel="nofollow" className={option}>
        Apple or Outlook
      </a>
      <a href={calendarPath(page)} rel="nofollow" download className={option}>
        Download a file (doesn&apos;t update)
      </a>
    </Dialog>
  );
}
