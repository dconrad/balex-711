import { defaults, parse, validate, type Data, type Repository } from "./data";

let database: Promise<IDBDatabase> | undefined;
function connect() {
  return (database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("balex-conquest", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("records");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      request.result.onclose = () => {
        database = undefined;
      };
      resolve(request.result);
    };
  }));
}
// A single transaction keeps the visit and its JPEG blobs together, even on quota failure.
export const local: Repository = {
  async load() {
    const db = await connect();
    const current = await new Promise<Data | undefined>((resolve, reject) => {
      const r = db.transaction("records").objectStore("records").get("journal");
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    if (current) return validate(current);
    const raw = localStorage.getItem("balex-v1");
    if (raw === null) return defaults;
    const legacy = parse(raw);
    await this.save(legacy);
    localStorage.removeItem("balex-v1");
    return legacy;
  },
  async save(data) {
    validate(data);
    const db = await connect();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("records", "readwrite");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      tx.objectStore("records").put(data, "journal");
    });
  },
};

export async function withImage<T>(
  blob: Blob,
  fn: (image: HTMLImageElement) => T,
) {
  const image = new Image();
  const url = URL.createObjectURL(blob);
  try {
    image.src = url;
    await image.decode();
    return fn(image);
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function compress(file: File) {
  if (file.type.includes("svg") || !file.type.startsWith("image/"))
    throw Error("Unsupported image");
  return withImage(file, (image) => {
    const canvas = document.createElement("canvas");
    const ratio = Math.min(
      1,
      1440 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    // Encode only the rendered pixels, stripping the source EXIF and GPS fields.
    return new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => {
          canvas.width = canvas.height = 0;
          if (blob) resolve(blob);
          else reject(Error("Encoding failed"));
        },
        "image/jpeg",
        0.8,
      ),
    );
  });
}
function encode(photo: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(photo);
  });
}
export async function archive(data: Data) {
  // Build the download in pieces so only one visit needs base64 encoding at a time.
  const chunks: BlobPart[] = [
    '{"version":2,"weights":',
    JSON.stringify(data.weights),
    ',"visits":[',
  ];
  for (const [i, v] of data.visits.entries()) {
    const photos = [];
    for (const p of v.photos ?? []) photos.push(await encode(p));
    if (i) chunks.push(",");
    chunks.push(new Blob([JSON.stringify({ ...v, photos })]));
  }
  return new Blob([...chunks, "]}"], { type: "application/json" });
}
export async function unpack(raw: string) {
  const d = JSON.parse(raw);
  if (d.version === 1) return parse(raw);
  if (d.version !== 2 || !Array.isArray(d.visits))
    throw Error("Invalid version");
  for (const visit of d.visits) {
    if (!Array.isArray(visit.photos)) throw Error("Missing photos");
    const photos = [];
    for (const url of visit.photos) {
      const prefix = "data:image/jpeg;base64,";
      if (typeof url !== "string" || !url.startsWith(prefix + "/9j/"))
        throw Error("Invalid photo");
      const p = new Blob(
        [
          Uint8Array.from(atob(url.slice(prefix.length)), (c) =>
            c.charCodeAt(0),
          ),
        ],
        { type: "image/jpeg" },
      );
      await withImage(p, (image) => {
        if (Math.max(image.naturalWidth, image.naturalHeight) > 1440)
          throw Error("Invalid dimensions");
      });
      photos.push(p);
    }
    visit.photos = photos;
  }
  return validate({ ...d, version: 1 });
}
