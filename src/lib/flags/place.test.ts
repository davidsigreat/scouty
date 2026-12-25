import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { REGIONS } from "../regions/list.ts";
import { US_STATES } from "../teams/filters.ts";
import { COUNTRY_CODES } from "./countries.ts";
import { flagsOf, splitPlace } from "./place.ts";

const short = (place: string) => {
  const { text, flags } = splitPlace(place);
  return [text, ...flags.map((f) => `${f.src?.slice(7, -4)}:${f.code}`)].join(" ");
};

test("a place becomes its city and flags", () => {
  assert.equal(short("Honolulu, HI, USA"), "Honolulu us:US us-hi:HI");
  assert.equal(short("Hilton, Honolulu, Hawaii, United States"), "Hilton, Honolulu us:US us-hi:HI");
  assert.equal(short("Cleveland, OHI, USA"), "Cleveland us:US us-oh:OH");
  assert.equal(short("San Juan, PR, USA"), "San Juan us:US pr:PR");
  assert.equal(short("Istanbul, 34, Türkiye"), "Istanbul tr:TR");
  assert.equal(short("Istanbul, Turkey"), "Istanbul tr:TR");
  assert.equal(short("Taipei, Taipei, Chinese Taipei"), "Taipei tw:TW");
  assert.equal(short("Tel-Aviv, Israel"), "Tel-Aviv il:IL");
  assert.equal(short("TX, USA"), " us:US us-tx:TX");
  assert.equal(short("Tbilisi, Georgia"), "Tbilisi ge:GE");
  assert.equal(short("Shenzhen, XX, China"), "Shenzhen cn:CN");
});

test("Canada's provinces and DC use their country's flag", () => {
  assert.equal(short("Toronto, ON, Canada"), "Toronto ca:ON");
  assert.equal(short("Montréal, Québec, Canada"), "Montréal ca:QC");
  assert.equal(short("Regina, SK, Canada"), "Regina ca:SK");
  assert.equal(short("Washington, DC, USA"), "Washington us:DC");
});

test("anything unknown stays as it is", () => {
  assert.equal(short("Online"), "Online");
  assert.equal(short("Fargo, 58102"), "Fargo, 58102");
  assert.equal(short(""), "");
  assert.equal(short("APO, AE, USA"), "APO us:AE");
});

test("every flag has its picture, and every region has a flag", () => {
  const has = (src: string | null) => assert.ok(src && existsSync(`public${src}`), String(src));
  for (const name of COUNTRY_CODES.keys()) flagsOf(name)!.forEach((f) => has(f.src));
  for (const s of US_STATES) flagsOf("USA", s.value)!.forEach((f) => has(f.src));
  for (const r of REGIONS) assert.ok(flagsOf(r.countries[0], r.state)?.length, r.name);
});
