import "server-only";
import { requestText, UpstreamError } from "./http";

/** Answers FIRST can say haven't changed since are kept, up to this many per client. */
const KNOWN_MAX = 60;

/**
 * A client for one of FIRST's event APIs, which work alike for FTC and FRC. It returns null if there's
 * no such team or event. `login` is read on each call, and is "username:key".
 */
export function firstClient(source: string, base: string, login: () => string) {
  /** Oldest first. */
  const known = new Map<string, { at: string; text: string }>();

  return async function ask<T>(path: string): Promise<T | null> {
    const token = Buffer.from(login()).toString("base64");
    const old = known.get(path);
    const headers = { Accept: "application/json", Authorization: `Basic ${token}`, ...(old && { "If-Modified-Since": old.at }) };
    const { res, text: body } = await requestText(source, `${base}${path}`, { headers }, 10_000);
    if (old && res.status === 304) return JSON.parse(old.text) as T;
    const text = body.trim();
    if (res.status === 404) return null;
    // Also how it answers for a team that isn't in the season.
    if (res.status === 400 && /not found/i.test(text)) return null;
    if (!res.ok) throw new UpstreamError(source, res.status, `HTTP ${res.status}`);
    if (!text) return null;
    let data: T;
    try {
      data = JSON.parse(text) as T;
    } catch {
      throw new UpstreamError(source, res.status, "response was not JSON"); // sometimes a web page
    }
    known.delete(path);
    const at = res.headers.get("last-modified");
    if (at) {
      known.set(path, { at, text });
      if (known.size > KNOWN_MAX) known.delete(known.keys().next().value!);
    }
    return data;
  };
}
