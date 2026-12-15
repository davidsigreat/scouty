import "server-only";
import { loadFrcEvent } from "@/lib/event/frc";

const EVENT_KEY = /^\d{4}[a-z0-9]+$/;

export function resolveEvent({ key }: { key: string }) {
  const k = decodeURIComponent(key).toLowerCase();
  return EVENT_KEY.test(k) ? loadFrcEvent(k) : Promise.resolve(null);
}

export const fallbackTitle = ({ key }: { key: string }) => `FRC ${key}`;
