import "server-only";

export const USER_AGENT = "Scouty/0.1 (FRC & FTC stats hub)";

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
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json", ...headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    throw new UpstreamError(source, 0, `request failed (${(e as Error).message})`);
  }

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
