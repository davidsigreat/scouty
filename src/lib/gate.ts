/**
 * Controls how requests reach a source that asks apps to go easy on it: how often one starts, how
 * many run at once, and a break when the source has trouble. Without a limit at once, a slow spell
 * would pile up requests, which slows the source down further.
 */
export type GateOptions = {
  /** Minimum time between starts. */
  spacingMs: number;
  /** Requests running at once. */
  maxActive: number;
  /** How long one may wait for its turn. */
  maxWaitMs: number;
  /** Failures in a row that start a break. */
  tripAfter: number;
  breakMs: number;
};

export type Refusal = "busy" | "down";

export class GateClosed extends Error {
  reason: Refusal;
  constructor(reason: Refusal) {
    super(reason);
    this.reason = reason;
  }
}

type Waiter = { go: () => void; refuse: (reason: Refusal) => void };

export class Gate {
  private waiting: Waiter[] = [];
  private active = 0;
  private nextStart = 0;
  private failures = 0;
  private breakUntil = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private o: GateOptions;

  constructor(options: GateOptions) {
    this.o = options;
  }

  /** Resolves when it's this request's turn. Call `leave` after it. Throws GateClosed if there won't be one soon. */
  enter(): Promise<void> {
    const now = Date.now();
    if (now < this.breakUntil) return Promise.reject(new GateClosed("down"));
    if (Math.max(0, this.nextStart - now) + this.waiting.length * this.o.spacingMs > this.o.maxWaitMs) return Promise.reject(new GateClosed("busy"));
    return new Promise((resolve, reject) => {
      const done = () => {
        clearTimeout(limit);
        this.waiting = this.waiting.filter((w) => w !== waiter);
      };
      const waiter: Waiter = {
        go: () => (done(), resolve()),
        refuse: (reason) => (done(), reject(new GateClosed(reason))),
      };
      const limit = setTimeout(() => waiter.refuse("busy"), this.o.maxWaitMs);
      this.waiting.push(waiter);
      this.advance();
    });
  }

  leave(ok: boolean) {
    this.active--;
    if (ok) this.failures = this.breakUntil = 0;
    else if (++this.failures >= this.o.tripAfter) {
      this.breakUntil = Date.now() + this.o.breakMs;
      for (const w of [...this.waiting]) w.refuse("down");
    }
    this.advance();
  }

  /** Starts nothing new for a while. */
  hold(ms: number) {
    this.nextStart = Math.max(this.nextStart, Date.now() + ms);
  }

  private advance() {
    // After a break, one request tries it out before the rest follow.
    const max = this.failures >= this.o.tripAfter ? 1 : this.o.maxActive;
    while (this.waiting.length && this.active < max) {
      const wait = this.nextStart - Date.now();
      if (wait > 0) {
        this.timer ??= setTimeout(() => {
          this.timer = null;
          this.advance();
        }, wait);
        return;
      }
      this.active++;
      this.nextStart = Date.now() + this.o.spacingMs;
      this.waiting[0].go();
    }
  }
}
