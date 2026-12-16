import { writeFileSync, readFileSync } from "node:fs";
const query =
  '[out:json][timeout:60];nwr["name"="7-Eleven"](45.35,-122.9,45.65,-122.38);out center;';
const endpoint =
  process.env.OVERPASS_URL || "https://overpass.private.coffee/api/interpreter";
const response = process.argv[2]
  ? null
  : await fetch(endpoint + "?" + new URLSearchParams({ data: query }), {
      headers: {
        "User-Agent":
          "Balex-Portland-Cycling-Map/1.0 (one-off OSM store export)",
      },
    });
const body = response
  ? await response.text()
  : readFileSync(process.argv[2], "utf8");
if (!body.trim().startsWith("{")) throw Error(body.slice(-550));
const data = JSON.parse(body);
if (data.remark || !data.elements?.length)
  throw Error(data.remark || "Empty response");
const features = [];
for (const row of data.elements.sort(
  (a, b) => Object.keys(b.tags).length - Object.keys(a.tags).length,
)) {
  const t = row.tags,
    { lat, lon } = row.center || row;
  if (!Number.isFinite(lat + lon) || t.shop === "vacant") continue;
  const address = [t["addr:housenumber"], t["addr:street"]]
    .filter(Boolean)
    .join(" ");
  const city = t["addr:city"] || "";
  const id = row.type + "/" + row.id;
  const duplicate = features.find(
    ({
      geometry: {
        coordinates: [x, y],
      },
      properties: p,
    }) =>
      Math.hypot((x - lon) * 78000, (y - lat) * 111000) < 45 ||
      (address &&
        city &&
        p.city === city &&
        p.address === address &&
        t["addr:housenumber"]),
  );
  if (duplicate) {
    duplicate.properties.aliases.push(id);
    continue;
  }
  features.push({
    type: "Feature",
    geometry: { type: "Point", coordinates: [lon, lat] },
    properties: { id, address, city, aliases: [], unverified: true },
  });
}
if (features.length < 30)
  throw Error("Unexpected store count " + features.length);
writeFileSync(
  "public/stores.geojson",
  JSON.stringify(
    {
      type: "FeatureCollection",
      source: "© OpenStreetMap contributors, ODbL",
      timestamp: data.osm3s.timestamp_osm_base,
      features,
    },
    null,
    2,
  ),
);
console.log(
  features.length,
  "stores",
  features.filter((f) => !f.properties.address).length,
  "missing addresses",
);
