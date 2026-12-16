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
  const d: Data = JSON.parse(raw);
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
    ids.add(v.id);
  }
  return d;
}
export interface Repository {
  load(): Promise<Data>;
  save(d: Data): Promise<void>;
}
export const local: Repository = {
  async load() {
    const raw = localStorage.getItem("balex-v1");
    return raw === null ? defaults : parse(raw);
  },
  async save(d) {
    const raw = JSON.stringify(d);
    parse(raw);
    localStorage.setItem("balex-v1", raw);
  },
};
