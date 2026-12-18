import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse, defaults, score, saved } from "../src/data.ts";
const visit = {
  date: "2026-12-24",
  id: "v",
  store: "node/1",
  items: [{ name: "mint", original: 250, paid: 99 }],
  ratings: [5, 3, 3, 3, 3, 3, 3],
};
test("weights normalize, including zeros", () => {
  assert.equal(score(visit.ratings, defaults.weights), 70);
  assert.equal(score(visit.ratings, [2, 0, 0, 0, 0, 0, 0]), 100);
});
test("integer cents and backup round trip", () => {
  const data = { ...defaults, visits: [visit] };
  assert.deepEqual(parse(JSON.stringify(data)), data);
  assert.equal(saved(visit), 151);
});
test("bad dates, prices, duplicate visits and zero weights fail validation", () => {
  for (const changes of [
    { visits: [visit, visit] },
    { weights: Array(7).fill(0) },
    { visits: [{ ...visit, date: "2026-02-31" }] },
    {
      visits: [
        { ...visit, items: [{ name: "chips", original: 20, paid: -5 }] },
      ],
    },
  ])
    assert.throws(() => parse(JSON.stringify({ ...defaults, ...changes })));
});
test("unique OSM IDs and Portland area points", () => {
  const { features } = JSON.parse(readFileSync("public/stores.geojson"));
  const ids = features.flatMap(({ properties: p }) => [p.id, ...p.aliases]);
  assert.equal(ids.length, new Set(ids).size);
  assert.ok(features.length >= 30);
  for (const f of features) {
    const [x, y] = f.geometry.coordinates;
    assert.ok(x >= -122.9 && x <= -122.38 && y >= 45.35 && y <= 45.65);
    assert.equal(typeof f.properties.unverified, "boolean");
  }
});

import { sightings, unique } from "../src/data.ts";
test("flavors ignore case and extra spaces, preserve history and latest sighting", () => {
  assert.deepEqual(unique([" Lime   Ice", "lime ice", "Berry"]), [
    "Lime Ice",
    "Berry",
  ]);
  const recent = {
    ...visit,
    date: "2026-12-10",
    flavors: ["Lime Ice", "Berry"],
  };
  const old = { ...recent, date: "2026-11-10", flavors: ["lime ice"] };
  const { flavors } = sightings([
    { id: "a", history: [recent, old] },
    { id: "b", history: [old] },
  ]);
  assert.equal(flavors[0].count, 1);
  assert.equal(flavors[1].stores.size, 2);
  assert.equal(flavors[1].count, 3);
  assert.equal(flavors[1].stores.get("a").date, recent.date);
});
test("all six discovery badges, with different stores and $5 threshold", () => {
  const photo = {
    ...visit,
    photos: [new Blob(["photo"])],
    items: [{ original: 500, paid: 0 }],
    flavors: Array.from({ length: 25 }, (_, i) => "Flavor " + i),
  };
  const rows = Array.from({ length: 10 }, (_, i) => ({
    id: String(i),
    history: [{ ...photo, flavors: i ? [] : photo.flavors }],
  }));
  const flags = (r) => sightings(r).badges.map((b) => b[2]);
  assert.deepEqual(flags(rows), Array(6).fill(true));
  const low = {
    ...photo,
    items: [{ original: 499, paid: 0 }],
    flavors: ["Ice"],
  };
  assert.deepEqual(
    flags([
      { id: "a", history: Array(10).fill(low) },
      { id: "b", history: [low] },
    ]),
    Array(6).fill(false),
  );
  assert.deepEqual(
    flags([
      { id: "a", history: [{ ...photo, flavors: photo.flavors.slice(0, 10) }] },
    ]),
    [false, true, true, true, false, true],
  );
});
test("legacy parser rejects malformed flavors and untrusted photo URLs", () => {
  for (const extra of [
    { flavors: [42] },
    { photos: ["https://example.org/photo"] },
  ])
    assert.throws(() =>
      parse(JSON.stringify({ ...defaults, visits: [{ ...visit, ...extra }] })),
    );
});
