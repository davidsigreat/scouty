/** Calendar files (.ics) and links that add events to a calendar. Pure, so it can be tested. */

export type CalendarEvent = {
  /** The event's page, "/frc/event/2026hiho". Also tells calendars which event it is when it's sent again. */
  path: string;
  name: string;
  /** First and last day. Only the date part is used: start times aren't published for every event. */
  start: string;
  end: string;
  where: string;
};

const compact = (iso: string) => iso.slice(0, 10).replaceAll("-", "");

/** All-day events end on the day after their last one. */
function days(e: CalendarEvent): [string, string] {
  const after = new Date(Date.parse(`${e.end.slice(0, 10)}T00:00:00Z`) + 86_400_000);
  return [compact(e.start), compact(after.toISOString())];
}

const text = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n");

/** Lines can't be longer than 75 bytes; the rest goes on lines that start with a space. */
function fold(line: string): string {
  const out: string[] = [];
  let cur = "";
  let size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > 75) {
      out.push(cur);
      cur = " ";
      size = 1;
    }
    cur += ch;
    size += n;
  }
  return [...out, cur].join("\r\n");
}

/** `name` is what a calendar app calls a subscribed calendar. Leave it out for a single event. */
export function icsFile(site: string, events: CalendarEvent[], now: Date, name?: string): string {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AllianceScope//Events//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...(name ? [`X-WR-CALNAME:${text(name)}`, "REFRESH-INTERVAL;VALUE=DURATION:P1D", "X-PUBLISHED-TTL:P1D"] : []),
    ...events.flatMap((e) => {
      const [start, end] = days(e);
      return [
        "BEGIN:VEVENT",
        `UID:${e.path.slice(1).replaceAll("/", "-")}@alliancescope.app`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${start}`,
        `DTEND;VALUE=DATE:${end}`,
        `SUMMARY:${text(e.name)}`,
        ...(e.where ? [`LOCATION:${text(e.where)}`] : []),
        `DESCRIPTION:${text(`Results and schedule: ${site}${e.path}`)}`,
        `URL:${site}${e.path}`,
        // Shows as free, so it doesn't block the whole day.
        "TRANSP:TRANSPARENT",
        "END:VEVENT",
      ];
    }),
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** Opens Google Calendar with the event filled in. */
export function googleEventLink(site: string, e: CalendarEvent): string {
  const q = new URLSearchParams({ action: "TEMPLATE", text: e.name, dates: days(e).join("/"), details: `Results and schedule: ${site}${e.path}` });
  if (e.where) q.set("location", e.where);
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** "/frc/event/2026hiho" or "/frc/team/4270" -> the address of its calendar file. */
export const calendarPath = (page: string): string => `/calendar${page}.ics`;

/** "webcal" makes calendar apps subscribe instead of saving a copy. */
export const subscribeLink = (site: string, page: string): string => `${site.replace(/^https?:/, "webcal:")}${calendarPath(page)}`;

export const googleSubscribeLink = (site: string, page: string): string => `https://calendar.google.com/calendar/r?${new URLSearchParams({ cid: subscribeLink(site, page) })}`;
