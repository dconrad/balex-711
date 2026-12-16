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
