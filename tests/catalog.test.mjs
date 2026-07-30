import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  buildNeighborhoods,
  normalizeCatalog,
  venueMatchesDay,
  venueMatchesNow,
} from "../lib/catalog.ts";

const rows = JSON.parse(
  await readFile(new URL("../public/data/5pm-bars.json", import.meta.url), "utf8"),
);
const venues = normalizeCatalog(rows);

test("bundles the complete 5PM NYC catalog", () => {
  assert.equal(venues.length, 2639);
  assert.equal(buildNeighborhoods(venues).length, 99);
  assert.equal(
    venues.filter((venue) => venue.neighborhood === "Morningside Heights")
      .length,
    28,
  );
});

test("parses day-specific and current-time happy hour windows", () => {
  const bob = venues.find((venue) => venue.name === "Bob's Your Uncle");
  assert.ok(bob);
  assert.equal(venueMatchesDay(bob, 3), true);
  assert.equal(venueMatchesNow(bob, 3, "17:00"), true);
  assert.equal(venueMatchesNow(bob, 3, "19:00"), false);
  assert.equal(venueMatchesDay(bob, 5), false);
});
