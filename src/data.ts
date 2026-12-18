export const categories = [
  "Bargains",
  "Slurpee selection",
  "Snacks",
  "Cleanliness",
  "Customer service",
  "Bicycle journey",
  "Atmosphere",
];
export type Purchase = { name: string; original: number; paid: number };
export type Visit = {
  id: string;
  store: string;
  date: string;
  ratings: number[];
  items: Purchase[];
  flavors?: string[];
  photos?: Blob[];
};
export type Data = { version: 1; weights: number[]; visits: Visit[] };
export const defaults: Data = {
  version: 1,
  weights: [25, 15, 10, 10, 10, 20, 10],
  visits: [],
};
export function score(r: number[], w: number[]) {
  return (
    (20 * r.reduce((s, n, i) => s + n * w[i], 0)) / w.reduce((a, b) => a + b)
  );
}
export function saved(v: Visit) {
  return v.items.reduce((s, p) => s + p.original - p.paid, 0);
}
function range(x: number, max: number, min = 0) {
  return Number.isInteger(x) && x >= min && x <= max;
}
export function parse(raw: string): Data {
  const d = JSON.parse(raw);
  validate(d);
  if (d.visits.some((v: Visit) => v.photos?.length))
    throw Error("Unexpected photo data");
  return d;
}
export function validate(d: Data) {
  const ids = new Set();
  if (
    d.version !== 1 ||
    !Array.isArray(d.weights) ||
    d.weights.length !== 7 ||
    !d.weights.every((n) => range(n, 100)) ||
    !d.weights.some(Boolean) ||
    !Array.isArray(d.visits)
  )
    throw Error("Invalid backup");
  for (const v of d.visits) {
    if (
      typeof v.id !== "string" ||
      !v.id ||
      ids.has(v.id) ||
      typeof v.store !== "string" ||
      !v.store ||
      typeof v.date !== "string" ||
      !/^\d{4}-\d\d-\d\d$/.test(v.date) ||
      new Date(v.date).toISOString().slice(0, 10) !== v.date ||
      !Array.isArray(v.ratings) ||
      v.ratings.length !== 7 ||
      !v.ratings.every((n) => range(n, 5, 1)) ||
      (v.flavors !== undefined &&
        (!Array.isArray(v.flavors) ||
          !v.flavors.every(
            (f) => typeof f === "string" && clean(f) && f.length <= 80,
          ))) ||
      (v.photos !== undefined &&
        (!Array.isArray(v.photos) ||
          !v.photos.every(
            (p) => p instanceof Blob && p.type === "image/jpeg" && p.size > 0,
          ))) ||
      !Array.isArray(v.items) ||
      !v.items.every(
        (p) =>
          typeof p.name === "string" &&
          p.name.trim() &&
          range(p.original, 99999999) &&
          range(p.paid, 99999999),
      )
    )
      throw Error("Invalid visit");
    if (v.flavors) v.flavors = unique(v.flavors);
    ids.add(v.id);
  }
  return d;
}
export interface Repository {
  load(): Promise<Data>;
  save(d: Data): Promise<void>;
}
export const clean = (s: string) => s.trim().replace(/\s+/g, " ");
export const flavorKey = (s: string) => clean(s).toLowerCase();
export function unique(names: string[]) {
  const result = new Map<string, string>();
  for (const name of names)
    if (!result.has(flavorKey(name))) result.set(flavorKey(name), clean(name));
  return [...result.values()];
}
export const starters = [
  "Coca-Cola",
  "Wild Cherry",
  "Blue Raspberry",
  "Piña Colada",
  "Mountain Dew",
  "Banana",
];
export type Spot = {
  id: string;
  address: string;
  city: string;
  history: Visit[];
};
export function sightings(rows: Spot[]) {
  const list = new Map<
    string,
    {
      name: string;
      stores: Map<string, { place: Spot; date: string }>;
      count: number;
    }
  >();
  let photographed = 0,
    rainbow = false,
    bargain = false;
  for (const place of rows) {
    if (place.history.some((v) => v.photos?.length)) photographed++;
    for (const v of place.history) {
      if (v.photos?.length && saved(v) >= 500) bargain = true;
      const flavors = unique(v.flavors ?? []);
      if (flavors.length >= 6) rainbow = true;
      for (const name of flavors) {
        const key = flavorKey(name);
        const entry = list.get(key) ?? { name, stores: new Map(), count: 0 };
        entry.count++;
        const previous = entry.stores.get(place.id);
        if (!previous || previous.date < v.date)
          entry.stores.set(place.id, { place, date: v.date });
        list.set(key, entry);
      }
    }
  }
  const flavors = [...list.values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const badges: [string, string, boolean][] = [
    ["Paparazzi", "Photograph 10 different stores", photographed >= 10],
    ["Slurpee Sommelier", "Discover 10 distinct flavors", list.size >= 10],
    [
      "Rare Specimen",
      "Spot a flavor at only one store",
      flavors.some((f) => f.stores.size === 1),
    ],
    ["Taste the Rainbow", "Find 6 flavors in one visit", rainbow],
    ["The Omniscient One", "Discover 25 distinct flavors", list.size >= 25],
    ["Bargain Evidence", "Take a photo on a visit saving $5 or more", bargain],
  ];
  return { flavors, badges };
}
