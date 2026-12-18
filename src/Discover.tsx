import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Images,
  Plus,
  Search,
  ChevronRight,
  X,
  CupSoda,
} from "lucide-react";
import {
  clean,
  flavorKey,
  unique,
  starters,
  type Spot,
  type sightings,
} from "./data";
import { compress } from "./storage";
type Discovery = ReturnType<typeof sightings>;
export function Finder({
  rows,
  flavors,
  select,
}: {
  rows: Spot[];
  flavors: Discovery["flavors"];
  select: (id: string) => void;
}) {
  const [query, search] = useState("");
  const [filter, pick] = useState("All");
  const matches = flavors.filter(
    (f) =>
      flavorKey(f.name).includes(flavorKey(query)) &&
      (filter === "All" ||
        (filter === "Seen once" ? f.count === 1 : f.stores.size === 1)),
  );
  const records = rows
    .flatMap((place) =>
      place.history.map((v) => ({
        place,
        date: v.date,
        count: v.flavors?.length ?? 0,
      })),
    )
    .sort((a, b) => b.count - a.count || b.date.localeCompare(a.date));
  const best = records[0];
  return (
    <section className="finder">
      <h2>
        <CupSoda /> Slurpee Finder
      </h2>
      <p>
        {flavors.length} flavors discovered · Based on past visits. Today’s
        lineup may differ.
      </p>
      {best?.count > 0 && (
        <button className="record" onClick={() => select(best.place.id)}>
          <span>
            <small>Most flavors in one visit · {best.date}</small>
            {best.place.address}
          </span>
          <strong>{best.count}</strong>
        </button>
      )}
      <label className="search">
        <Search />
        <input
          type="search"
          placeholder="Search flavors"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <div className="chips">
        {["All", "Seen once", "One store"].map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => pick(f)}>
            {f}
          </button>
        ))}
      </div>
      {!matches.length && (
        <p>
          {flavors.length
            ? "No matching flavors. Try another search."
            : "Log flavors during a visit to start your collection. Even Balex has to check the Slurpee machine."}
        </p>
      )}
      {matches.map((f) => {
        const spots = [...f.stores.values()].sort((a, b) =>
          b.date.localeCompare(a.date),
        );
        return (
          <details key={f.name} open={Boolean(query.trim()) || undefined}>
            <summary>
              {f.name}
              <small>
                {spots.length} {spots.length === 1 ? "store" : "stores"} · Last
                seen {spots[0].date}
              </small>
            </summary>
            {spots.map(({ place, date }) => (
              <button
                className="spot"
                key={place.id}
                onClick={() => select(place.id)}
              >
                <span>
                  {place.address}
                  <small>
                    {place.city} · {date}
                  </small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </details>
        );
      })}
    </section>
  );
}
export function Flavors({
  known,
  selected,
  toggle,
  draft,
  write,
  add,
}: {
  known: string[];
  selected: string[];
  toggle: (name: string) => void;
  draft: string;
  write: (name: string) => void;
  add: () => void;
}) {
  return (
    <>
      <h3>Slurpee flavors spotted</h3>
      <div className="chips">
        {unique([...starters, ...known, ...selected]).map((name) => (
          <button
            type="button"
            key={name}
            aria-label={name}
            aria-pressed={selected.some(
              (f) => flavorKey(f) === flavorKey(name),
            )}
            onClick={() => toggle(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="newFlavor">
        <input
          placeholder="Another flavor"
          aria-label="Another flavor"
          maxLength={80}
          value={draft}
          onChange={(e) => write(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" disabled={!clean(draft)} onClick={add}>
          <Plus size={18} />
          Add flavor
        </button>
      </div>
    </>
  );
}
function Photo({ blob, alt }: { blob: Blob; alt: string }) {
  const [src, set] = useState<string>();
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    set(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return src ? (
    <img
      src={src}
      alt={alt}
      loading={alt === "Enlarged visit" ? "eager" : "lazy"}
    />
  ) : null;
}
export function Gallery({
  photos = [],
  remove,
}: {
  photos?: Blob[];
  remove?: (i: number) => void;
}) {
  const [large, show] = useState<Blob>();
  const viewer = useRef<HTMLDialogElement>(null);
  if (!photos.length) return null;
  return (
    <div className="gallery">
      {photos.map((photo, i) => (
        <div key={i}>
          <button
            type="button"
            aria-label={"Enlarge photo " + (i + 1)}
            onClick={() => {
              show(photo);
              viewer.current?.showModal();
            }}
          >
            <Photo blob={photo} alt={"Visit photo " + (i + 1)} />
          </button>
          {remove && (
            <button
              type="button"
              className="remove"
              aria-label={"Remove photo " + (i + 1)}
              onClick={() => remove(i)}
            >
              <X size={18} />
            </button>
          )}
        </div>
      ))}
      <dialog
        className="viewer"
        ref={viewer}
        onClose={(e) => {
          e.stopPropagation();
          show(undefined);
        }}
      >
        <button
          type="button"
          aria-label="Close photo"
          onClick={() => viewer.current?.close()}
        >
          <X />
        </button>
        {large && <Photo blob={large} alt="Enlarged visit" />}
      </dialog>
    </div>
  );
}
export function PhotoPicker({
  busy,
  setBusy,
  append,
}: {
  busy: boolean;
  setBusy: (busy: boolean) => void;
  append: (photos: Blob[]) => void;
}) {
  const camera = useRef<HTMLInputElement>(null),
    library = useRef<HTMLInputElement>(null);
  const [error, report] = useState("");
  async function read(input: HTMLInputElement) {
    const files = Array.from(input.files ?? []);
    input.value = "";
    report("");
    setBusy(true);
    const photos: Blob[] = [];
    for (const file of files) {
      try {
        photos.push(await compress(file));
      } catch {
        report("Some photos could not be opened. Try JPEG or PNG.");
      }
    }
    append(photos);
    setBusy(false);
  }
  return (
    <>
      <h3>Visit photos</h3>
      <small>Private on this device · Location metadata removed</small>
      <div className="actions">
        <button
          disabled={busy}
          type="button"
          onClick={() => camera.current?.click()}
        >
          <Camera size={19} />
          Take photo
        </button>
        <button
          disabled={busy}
          type="button"
          onClick={() => library.current?.click()}
        >
          <Images size={19} />
          Add photos
        </button>
      </div>
      <input
        hidden
        type="file"
        ref={camera}
        aria-label="Camera"
        accept="image/*"
        capture="environment"
        onChange={(e) => read(e.target)}
      />
      <input
        hidden
        type="file"
        ref={library}
        aria-label="Photo library"
        accept="image/*"
        multiple
        onChange={(e) => read(e.target)}
      />
      {busy && <p role="status">Preparing photos…</p>}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
