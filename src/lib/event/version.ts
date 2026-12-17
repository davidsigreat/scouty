import { createHash } from "node:crypto";

/** A short code that changes whenever the data does, so a live page can tell if it's out of date. */
export const versionOf = (data: unknown): string => createHash("sha256").update(JSON.stringify(data)).digest("base64url").slice(0, 16);
