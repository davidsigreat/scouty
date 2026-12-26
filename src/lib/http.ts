import "server-only";

import { Gate, GateClosed } from "./gate";
import { SITE_URL } from "./site";

/** FTCScout asks apps to identify themselves, so this links to the deployed site. */
const USER_AGENT = `AllianceScope/0.1 (FRC & FTC stats hub; ${SITE_URL ? `+${SITE_URL}/privacy` : "local development"})`;

export class UpstreamError extends Error {
  constructor(
    public source: string,
    public status: number,
    message: string,
  ) {
    super(`${source}: ${message}`);
  }
}

/**
 * FTCScout asks for ~1-2 requests/s and its CDN blocks above 2.5 (https://ftcscout.org/api/terms).
 * It also runs out of database connections when many run at once. Each server instance keeps its own pace.
 */
const GATES: Record<string, Gate | undefined> = {
  FTCScout: new Gate({ spacingMs: 550, maxActive: 4, maxWaitMs: 15_000, tripAfter: 4, breakMs: 20_000 }),
  // FIRST gives no number, but blocks keys that ask for too much. An event takes about 8 requests of 0.15 s.
  // Its FRC and FTC APIs are separate, each with its own key.
  "FIRST FRC": new Gate({ spacingMs: 60, maxActive: 8, maxWaitMs: 20_000, tripAfter: 6, breakMs: 15_000 }),
  FIRST: new Gate({ spacingMs: 60, maxActive: 8, maxWaitMs: 20_000, tripAfter: 6, breakMs: 15_000 }),
};

/** Wait before asking a source again after it had trouble. */
export const RETRY_MS = 1500;

async function takeTurn(source: string) {
  try {
    await GATES[source]?.enter();
  } catch (e) {
    if (!(e instanceof GateClosed)) throw e;
    if (e.reason === "down") throw new UpstreamError(source, 503, "not responding right now, try again in a minute");
    throw new UpstreamError(source, 429, "too many requests right now, try again in a moment");
  }
}

/** Starts no new requests to this source for a while. Returns once that's over. */
export async function backOff(source: string, ms: number): Promise<void> {
  GATES[source]?.hold(ms);
  await new Promise((r) => setTimeout(r, ms));
}

/** fetch() with our User-Agent, a timeout, per-source limits, and retries when the source is overloaded. */
export async function request(source: string, url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    await takeTurn(source);
    let res: Response | null = null;
    try {
      res = await fetch(url, {
        ...init,
        headers: { "User-Agent": USER_AGENT, ...init.headers },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      throw new UpstreamError(source, 0, `request failed (${(e as Error).message})`);
    } finally {
      GATES[source]?.leave(res !== null && res.status < 500 && res.status !== 429);
    }
    // A gateway error is often over in a moment, but only sources with a gate are safe to ask again.
    const again = res.status === 429 ? attempt < 2 : GATES[source] && [502, 503, 504].includes(res.status) && attempt < 1;
    if (!again) return res;
    const asked = Number(res.headers.get("retry-after"));
    const wait = asked > 0 ? asked * 1000 : RETRY_MS * (attempt + 1);
    if (wait > 5000) return res;
    // Holds back everyone else using this source too.
    await backOff(source, wait);
  }
}

/** Asks once more if the connection drops partway through the answer. */
export async function requestText(source: string, url: string, init: RequestInit, timeoutMs: number): Promise<{ res: Response; text: string }> {
  for (let attempt = 0; ; attempt++) {
    const res = await request(source, url, init, timeoutMs);
    try {
      return { res, text: await res.text() };
    } catch (e) {
      if (attempt) throw new UpstreamError(source, 0, `request failed (${(e as Error).message})`);
    }
  }
}

/**
 * Fetch JSON from an upstream API.
 * Returns `null` for 404 (missing team/event), throws UpstreamError otherwise.
 * Parses defensively: some FIRST endpoints return an HTML page instead of JSON.
 */
export async function fetchJson<T>(
  source: string,
  url: string,
  headers: Record<string, string> = {},
  timeoutMs = 10_000,
): Promise<T | null> {
  const { res, text: body } = await requestText(source, url, { headers: { Accept: "application/json", ...headers } }, timeoutMs);

  if (res.status === 404) return null;
  if (!res.ok) throw new UpstreamError(source, res.status, `HTTP ${res.status}`);

  const text = body.trim();
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new UpstreamError(source, res.status, "response was not JSON");
  }
}
