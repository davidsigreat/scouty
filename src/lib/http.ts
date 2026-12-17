import "server-only";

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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Minimum time between request starts, per source. FTCScout asks for ~1-2 requests/s and its CDN
 * blocks above 2.5 (https://ftcscout.org/api/terms). Each server instance keeps its own pace.
 */
const SPACING_MS: Record<string, number> = { FTCScout: 550 };
const MAX_WAIT_MS = 15_000;
const nextSlot = new Map<string, number>();

async function takeTurn(source: string) {
  const spacing = SPACING_MS[source];
  if (!spacing) return;
  const now = Date.now();
  const at = Math.max(now, nextSlot.get(source) ?? 0);
  if (at - now > MAX_WAIT_MS) throw new UpstreamError(source, 429, "too many requests right now, try again in a moment");
  nextSlot.set(source, at + spacing);
  if (at > now) await sleep(at - now);
}

/** fetch() with our User-Agent, a timeout, per-source pacing, and retries when the source says "slow down". */
export async function request(source: string, url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    await takeTurn(source);
    let res: Response;
    try {
      res = await fetch(url, {
        ...init,
        headers: { "User-Agent": USER_AGENT, ...init.headers },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      throw new UpstreamError(source, 0, `request failed (${(e as Error).message})`);
    }
    if (res.status !== 429 || attempt === 2) return res;
    const asked = Number(res.headers.get("retry-after"));
    const wait = asked > 0 ? asked * 1000 : 1500 * (attempt + 1);
    if (wait > 5000) return res;
    // Hold back everyone else using this source too.
    nextSlot.set(source, Math.max(nextSlot.get(source) ?? 0, Date.now() + wait));
    await sleep(wait);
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
  const res = await request(source, url, { headers: { Accept: "application/json", ...headers } }, timeoutMs);

  if (res.status === 404) return null;
  if (!res.ok) throw new UpstreamError(source, res.status, `HTTP ${res.status}`);

  const text = (await res.text()).trim();
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new UpstreamError(source, res.status, "response was not JSON");
  }
}
