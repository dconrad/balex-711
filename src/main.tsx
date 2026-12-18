import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Map as MapIcon,
  Trophy,
  Award,
  Settings,
  Shuffle,
  Bike,
  Wallet,
  Star,
  X,
  Plus,
  Download,
  Upload,
  Store,
  Search,
  Trash2,
  ArrowUpDown,
  MapPin,
  CupSoda,
} from "lucide-react";
import {
  sightings,
  unique,
  flavorKey,
  clean,
  categories,
  score,
  saved,
  type Data,
  type Visit,
} from "./data";
import { local, archive, unpack } from "./storage";
import { Gallery, Flavors, PhotoPicker, Finder } from "./Discover";
import Scenery from "./Scenery";
import "./style.css";
type Place = {
  id: string;
  address: string;
  city: string;
  aliases: string[];
  point: L.LatLngTuple;
  unverified: boolean;
};
type Row = Place & { history: Visit[]; rating: number; total: number };
const money = (c: number) =>
  (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
const pages = ["Map", "Leaderboard", "Slurpees", "Badges", "Settings"];
function Atlas({
  rows,
  select,
}: {
  rows: Row[];
  select: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const [filter, setFilter] = useState("All stores");
  useEffect(() => {
    const m = (map.current = L.map(box.current!, {
      zoomControl: false,
    }).setView([45.518, -122.637], 12));
    L.control.zoom({ position: "bottomright" }).addTo(m);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).addTo(m);
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(box.current!);
    return () => {
      observer.disconnect();
      m.remove();
    };
  }, []);
  useEffect(() => {
    const group = L.layerGroup().addTo(map.current!);
    rows.forEach((r) => {
      const done = r.history.length > 0;
      if (filter !== "All stores" && done !== (filter === "Visited")) return;
      const icon = L.divIcon({
        className: "pin " + (done ? "green" : ""),
        html: "<span>" + (done ? "✓" : "") + "</span>",
        iconSize: [26, 26],
        iconAnchor: [13, 29],
      });
      L.marker(r.point, { icon, title: r.address })
        .on("click", () => select(r.id))
        .addTo(group);
    });
    return () => {
      group.remove();
    };
  }, [rows, filter]);
  return (
    <section className="atlas">
      <div className="toolbar">
        <h2>Store map</h2>
        <select
          aria-label="Filter map"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option>All stores</option>
          <option>Visited</option>
          <option>Unvisited</option>
        </select>
        <button
          onClick={() =>
            map.current?.fitBounds(
              rows.map((r) => r.point),
              { padding: [32, 32] },
            )
          }
        >
          Fit all
        </button>
      </div>
      <div ref={box} className="map" />
      <div className="legend">
        <i />
        Unvisited
        <i className="green" />
        Visited
      </div>
    </section>
  );
}
function Board({
  rows,
  select,
}: {
  rows: Row[];
  select: (id: string) => void;
}) {
  const [q, query] = useState("");
  const [sort, setSort] = useState(2);
  const [dir, direction] = useState(-1);
  const val = (r: Row) =>
    [r.address, r.history.length, r.rating, r.total][sort];
  return (
    <section>
      <h2>Store leaderboard</h2>
      <label className="search">
        <Search />
        <input
          placeholder="Search street or city"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
      </label>
      <table>
        <thead>
          <tr>
            {["Store", "Visits", "Score", "Saved"].map((s, i) => (
              <th key={s}>
                <button
                  onClick={() => {
                    setSort(i);
                    direction(sort === i ? -dir : i === 0 ? 1 : -1);
                  }}
                >
                  {s}
                  {sort === i ? (
                    dir > 0 ? (
                      " ↑"
                    ) : (
                      " ↓"
                    )
                  ) : (
                    <ArrowUpDown size={12} />
                  )}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows
            .filter((r) =>
              (r.address + " " + r.city)
                .toLowerCase()
                .includes(q.toLowerCase()),
            )
            .sort((a, b) =>
              val(a) === val(b) ? 0 : val(a) > val(b) ? dir : -dir,
            )
            .map((r) => (
              <tr key={r.id} onClick={() => select(r.id)}>
                <td>
                  <button>{r.address}</button>
                  <small>{r.city}</small>
                </td>
                <td>{r.history.length}</td>
                <td>{Math.round(r.rating) || "—"}</td>
                <td>{money(r.total)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </section>
  );
}
function Editor({
  initial,
  known,
  weights,
  save,
  cancel,
}: {
  initial: Visit;
  known: string[];
  weights: number[];
  save: (v: Visit) => void;
  cancel: () => void;
}) {
  const [v, set] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [draft, write] = useState("");
  const selected = v.flavors ?? [];
  const withDraft = () =>
    clean(draft) ? unique([...selected, draft]) : selected;
  const keys = useRef(initial.items.map((_, i) => i));
  const serial = useRef(initial.items.length);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) save({ ...v, flavors: withDraft() });
      }}
    >
      <label>
        Visit date{" "}
        <input
          type="date"
          required
          max={today()}
          value={v.date}
          onChange={(e) => set({ ...v, date: e.target.value })}
        />
      </label>
      <h3>Ratings · {Math.round(score(v.ratings, weights))}/100</h3>
      {categories.map((c, i) => (
        <div className="rate" key={c}>
          {c}
          <div>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                type="button"
                aria-label={c + " " + n}
                aria-pressed={v.ratings[i] === n}
                key={n}
                onClick={() =>
                  set({
                    ...v,
                    ratings: v.ratings.map((x, j) => (i === j ? n : x)),
                  })
                }
              >
                <Star size={20} fill={v.ratings[i] >= n ? "#ff9825" : "none"} />
              </button>
            ))}
          </div>
        </div>
      ))}
      <Flavors
        known={known}
        selected={selected}
        draft={draft}
        write={write}
        add={() => {
          set({ ...v, flavors: withDraft() });
          write("");
        }}
        toggle={(name) => {
          const remaining = selected.filter(
            (f) => flavorKey(f) !== flavorKey(name),
          );
          set({
            ...v,
            flavors:
              remaining.length === selected.length
                ? [...selected, name]
                : remaining,
          });
        }}
      />
      <PhotoPicker
        busy={busy}
        setBusy={setBusy}
        append={(photos) =>
          set((prev) => ({
            ...prev,
            photos: [...(prev.photos ?? []), ...photos],
          }))
        }
      />
      <Gallery
        photos={v.photos}
        remove={(i) =>
          set({ ...v, photos: v.photos?.filter((_, j) => i !== j) })
        }
      />
      <h3>Purchases · {money(saved(v))} saved</h3>
      {v.items.map((p, i) => (
        <div className="purchase" key={keys.current[i]}>
          {(["name", "original", "paid"] as const).map((k, j) => (
            <label key={k}>
              {["Item", "Original $", "Paid $"][j]}
              <input
                required
                pattern={j ? undefined : ".*\\S.*"}
                type={j ? "number" : "text"}
                min="0"
                max="999999.99"
                step=".01"
                value={k === "name" ? p.name : undefined}
                defaultValue={k === "name" ? undefined : p[k] / 100}
                onChange={(e) =>
                  set({
                    ...v,
                    items: v.items.map((a, b) =>
                      b === i
                        ? {
                            ...a,
                            [k]: j
                              ? Math.round(+e.target.value * 100)
                              : e.target.value,
                          }
                        : a,
                    ),
                  })
                }
              />
            </label>
          ))}
          <button
            type="button"
            aria-label="Remove purchase"
            onClick={() => {
              keys.current.splice(i, 1);
              set({ ...v, items: v.items.filter((_, j) => i !== j) });
            }}
          >
            <Trash2 size={18} />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => {
          keys.current.push(serial.current++);
          set({
            ...v,
            items: [...v.items, { name: "", original: 0, paid: 0 }],
          });
        }}
      >
        <Plus />
        Add purchase
      </button>
      <div className="actions">
        <button type="button" onClick={cancel}>
          Cancel
        </button>
        <button disabled={busy} className="primary">
          Save visit
        </button>
      </div>
    </form>
  );
}
function App({ places, initial }: { places: Place[]; initial: Data }) {
  const [data, set] = useState(initial),
    [page, go] = useState(0),
    [id, select] = useState(""),
    [edit, open] = useState<Visit | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const { visits, weights } = data;
  const rows = places.map((p) => {
    const history = visits
      .filter((v) => v.store === p.id || p.aliases.includes(v.store))
      .sort((a, b) => b.date.localeCompare(a.date));
    return {
      ...p,
      history,
      rating:
        history.reduce((a, v) => a + score(v.ratings, weights), 0) /
        (history.length || 1),
      total: history.reduce((a, v) => a + saved(v), 0),
    };
  });
  const discovery = sightings(rows);
  const active = rows.find((r) => r.id === id);
  const remaining = rows.filter((r) => !r.history.length),
    count = rows.length - remaining.length,
    percent = Math.floor((count * 100) / rows.length);
  const best = rows
    .filter((r) => r.rating)
    .sort((a, b) => b.rating - a.rating)[0];
  const total = visits.reduce((s, v) => s + saved(v), 0);
  useEffect(() => {
    if (active) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    }
  }, [id, edit !== null]);
  async function persist(next: Data) {
    try {
      await local.save(next);
      set(next);
      open(null);
    } catch {
      alert("Could not save. Check your entries and available device storage.");
    }
  }
  async function backup() {
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await archive(data));
      a.download = "balex-" + today() + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    } catch {
      alert("Unable to export photos. Check available storage.");
    }
  }
  async function restore(file: File) {
    try {
      const next = await unpack(await file.text());
      if (
        next.visits.some(
          (v) =>
            !places.some(
              (p) => p.id === v.store || p.aliases.includes(v.store),
            ),
        )
      )
        throw Error();
      if (
        confirm(
          "Replace all local visits, photos and weights with this backup (" +
            next.visits.length +
            " visits)?",
        )
      )
        await persist(next);
    } catch {
      alert("Invalid backup or unknown store. No changes made.");
    }
  }
  const badges: [string, string, boolean][] = [
    ["First pedal", "Visit your first store", count > 0],
    ["Lucky seven", "Visit 7 different stores", count >= 7],
    [
      "Regular legend",
      "Visit one location 3 times",
      rows.some((r) => r.history.length >= 3),
    ],
    ["Bargain oracle", "Save $7.11 in total", total >= 711],
    [
      "Slurpee scholar",
      "Give a Slurpee selection 5 stars",
      visits.some((v) => v.ratings[1] === 5),
    ],
    ...discovery.badges,
    ["Omniscient Balex", "Conquer every store", !remaining.length],
  ];
  return (
    <>
      <header>
        <div className="wrap">
          <img src="./192.png" width="46" alt="" />
          <h1>
            Balex’s 7-Eleven <em>Conquest</em>
          </h1>
          <nav>
            {[MapIcon, Trophy, CupSoda, Award, Settings].map((Icon, i) => (
              <button
                key={i}
                className={page === i ? "on" : ""}
                onClick={() => {
                  go(i);
                  window.scrollTo(0, 0);
                }}
              >
                <Icon size={20} />
                {pages[i]}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className="wrap">
        {page === 0 ? (
          <>
            <article>
              <Scenery />
              <div className="hero">
                <b>
                  <MapPin size={16} /> PORTLAND, OR
                </b>
                <h2>
                  {count} <span>/ {rows.length}</span> stores conquered
                </h2>
                <div className="progress">
                  <div>
                    <div style={{ width: percent + "%" }} />
                  </div>
                  {percent}%
                </div>
                <button
                  disabled={!remaining.length}
                  className="random"
                  onClick={() =>
                    select(
                      remaining[Math.floor(Math.random() * remaining.length)]
                        .id,
                    )
                  }
                >
                  <Shuffle size={19} />
                  Random destination
                </button>
              </div>
            </article>
            <section className="stats">
              {[Bike, Wallet, Star].map((Icon, i) => (
                <button
                  key={i}
                  onClick={() => (i === 2 && best ? select(best.id) : go(1))}
                >
                  <Icon />
                  <div>
                    <small>
                      {["Total visits", "Total saved", "Top score"][i]}
                    </small>
                    <strong>
                      {
                        [
                          visits.length,
                          money(total),
                          best ? Math.round(best.rating) + "/100" : "—",
                        ][i]
                      }
                    </strong>
                    {i === 2 && best && <small>{best.address}</small>}
                  </div>
                </button>
              ))}
            </section>
            <Atlas rows={rows} select={select} />
          </>
        ) : page === 1 ? (
          <Board rows={rows} select={select} />
        ) : page === 2 ? (
          <Finder rows={rows} flavors={discovery.flavors} select={select} />
        ) : page === 3 ? (
          <section>
            <h2>
              Badges · {badges.filter((b) => b[2]).length} / {badges.length}
            </h2>
            {badges.map(([title, detail, done]) => (
              <div className="badge" key={title}>
                <Award size={36} color={done ? "#ef721e" : "#899993"} />
                <div>
                  <strong>{title}</strong>
                  <small>{detail}</small>
                </div>
                {done ? "Earned" : "Locked"}
              </div>
            ))}
          </section>
        ) : (
          <section>
            <h2>Settings</h2>
            <h3>Rating weights</h3>
            <p>Higher numbers count more. Changes recalculate all scores.</p>
            {categories.map((c, i) => (
              <label key={c}>
                {c}
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={weights[i]}
                  onChange={(e) => {
                    const w = weights.map((v, j) =>
                      i === j ? +e.target.value : v,
                    );
                    if (w.some(Boolean)) persist({ ...data, weights: w });
                  }}
                />
                {weights[i]}
              </label>
            ))}
            <h3>Local backup</h3>
            <p>
              Backups include private photos, flavors, visits and weights. Keep
              the file private. Export before clearing browser data or switching
              phones.
            </p>
            <div className="actions">
              <button className="primary" onClick={backup}>
                <Download />
                Export JSON
              </button>
              <button onClick={() => document.getElementById("file")?.click()}>
                <Upload />
                Import JSON
              </button>
              <input
                hidden
                id="file"
                type="file"
                accept=".json,application/json"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) restore(f);
                  e.target.value = "";
                }}
              />
            </div>
            <p>Merry Christmas, Balex! Even omniscience needs a backup.</p>
          </section>
        )}
        <footer>
          Balex knows all. Especially what’s on sale.
          <br />
          Store data ©{" "}
          <a href="https://www.openstreetmap.org/copyright">
            OpenStreetMap contributors
          </a>{" "}
          · Unverified
        </footer>
      </main>
      <dialog
        ref={dialog}
        onClose={() => {
          select("");
          open(null);
        }}
      >
        {active && (
          <>
            <button
              className="close"
              aria-label="Close"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
            <b>
              <Store size={18} /> 7-Eleven
            </b>
            <h2>{active.address}</h2>
            <small>
              {active.city} ·{" "}
              <a
                href={"https://www.openstreetmap.org/" + active.id}
                target="_blank"
                rel="noreferrer"
              >
                {active.unverified ? "Unverified location" : "View map"}
              </a>
            </small>
            {edit ? (
              <Editor
                initial={edit}
                known={discovery.flavors.map((f) => f.name)}
                weights={weights}
                cancel={() => open(null)}
                save={(v) =>
                  persist({
                    ...data,
                    visits: [v, ...visits.filter((a) => a.id !== v.id)],
                  })
                }
              />
            ) : (
              <>
                <div className="actions">
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={
                      "https://www.google.com/maps/dir/?api=1&travelmode=bicycling&destination=" +
                      active.point.join(",")
                    }
                  >
                    <Bike />
                    Bike route
                  </a>
                  <button
                    className="primary"
                    onClick={() =>
                      open({
                        id: crypto.randomUUID(),
                        date: today(),
                        store: id,
                        items: [],
                        ratings: weights.map(() => 3),
                      })
                    }
                  >
                    <Plus />
                    Log visit
                  </button>
                </div>
                <h3>
                  Visit history{" "}
                  {active.rating > 0 &&
                    "· " + Math.round(active.rating) + "/100"}
                </h3>
                {!active.history.length && (
                  <p>Uncharted territory. Even for Balex.</p>
                )}
                {active.history.map((v) => (
                  <details key={v.id}>
                    <summary>
                      {v.date} · {Math.round(score(v.ratings, weights))}/100 ·{" "}
                      {money(saved(v))} saved
                      {v.photos?.length || v.flavors?.length ? (
                        <small>
                          {v.flavors?.length ?? 0}{" "}
                          {v.flavors?.length === 1 ? "flavor" : "flavors"} ·{" "}
                          {v.photos?.length ?? 0}{" "}
                          {v.photos?.length === 1 ? "photo" : "photos"}
                        </small>
                      ) : null}
                    </summary>
                    {!!v.flavors?.length && (
                      <p className="flavorList">
                        Slurpees · {v.flavors.join(", ")}
                      </p>
                    )}
                    <Gallery photos={v.photos} />
                    {categories.map((c, i) => (
                      <p key={c}>
                        {c} · {v.ratings[i]}/5
                      </p>
                    ))}
                    {v.items.map((p, i) => (
                      <p key={i}>
                        {p.name} · <s>{money(p.original)}</s> → {money(p.paid)}
                      </p>
                    ))}
                    <div className="actions">
                      <button onClick={() => open(v)}>Edit</button>
                      <button
                        onClick={() =>
                          confirm(
                            "Delete this visit, its photos, flavors and purchases?",
                          ) &&
                          persist({
                            ...data,
                            visits: visits.filter((a) => a.id !== v.id),
                          })
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </details>
                ))}
              </>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
Promise.all([fetch("./stores.geojson").then((r) => r.json()), local.load()])
  .then(([geo, initial]) => {
    const places = geo.features.map(
      (f: { properties: Place; geometry: { coordinates: number[] } }) => {
        const [x, y] = f.geometry.coordinates;
        return {
          ...f.properties,
          point: [y, x],
          address: f.properties.address || y.toFixed(5) + ", " + x.toFixed(5),
        };
      },
    );
    root.render(<App places={places} initial={initial} />);
  })
  .catch(() =>
    root.render(
      <p>
        Unable to load stores or local records. Check your connection and
        browser storage, then reload.
      </p>,
    ),
  );
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js");
