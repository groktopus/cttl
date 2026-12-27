import { MAX_BYTES, MAX_CAPTIONS, MAX_VIDEO_BYTES, type Chunk, type Evidence, type Session } from "./model.js";

const NAME = "cttl";
let opening: Promise<IDBDatabase> | undefined;

function database(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore("sessions", { keyPath: "id" });
      db.createObjectStore("chunks", { keyPath: ["sessionId", "sequence"] });
      db.createObjectStore("evidence", { keyPath: ["sessionId", "sequence"] });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error: unknown) => {
    opening = undefined;
    throw error;
  });
  return opening;
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction<T>(
  stores: string[],
  mode: IDBTransactionMode,
  run: (tx: IDBTransaction) => Promise<T>,
): Promise<T> {
  const db = await database();
  const tx = db.transaction(stores, mode, mode === "readwrite" ? { durability: "strict" } : undefined);
  const committed = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("Recording storage transaction stopped."));
  });
  const work = run(tx).catch((error: unknown) => {
    try {
      tx.abort();
    } catch {
      // The browser can already have aborted the transaction.
    }
    throw error;
  });
  const [value] = await Promise.all([work, committed]);
  return value;
}

function forSession(id: string): IDBKeyRange {
  return IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]);
}

export function begin(session: Session): Promise<void> {
  return transaction(["sessions"], "readwrite", async (tx) => {
    await result(tx.objectStore("sessions").add(session));
  });
}

export function sessions(): Promise<Session[]> {
  return transaction(["sessions"], "readonly", async (tx) => {
    const rows: Session[] = await result(tx.objectStore("sessions").getAll());
    return rows.sort((a, b) => b.startedAt - a.startedAt);
  });
}

export async function commitChunk(chunk: Chunk): Promise<void> {
  const digest = await crypto.subtle.digest("SHA-256", await chunk.audio.arrayBuffer());
  const sha256 = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return transaction(["sessions", "chunks"], "readwrite", async (tx) => {
    const store = tx.objectStore("sessions");
    const row: Session | undefined = await result(store.get(chunk.sessionId));
    if (!row || row.state !== "recording" || row.chunks !== chunk.sequence) {
      throw new Error("The recording has already ended or its audio is out of order.");
    }
    const rows: Session[] = await result(store.getAll());
    const mode = row.mode ?? "audio";
    const limit = mode === "video" ? MAX_VIDEO_BYTES : MAX_BYTES;
    const used = rows.filter((item) => (item.mode ?? "audio") === mode).reduce((total, item) => total + item.bytes, 0);
    if (used + chunk.audio.size > limit) {
      throw new Error("Recording storage is full. Download and delete older recordings to make room.");
    }
    await result(tx.objectStore("chunks").add({ ...chunk, sha256 }));
    row.captureOriginUtcMs ??= chunk.captureOriginUtcMs;
    row.chunks++;
    row.bytes += chunk.audio.size;
    row.mediaEndMs = chunk.endMs;
    await result(store.put(row));
  });
}

export function putEvidence(event: Omit<Evidence, "sequence">): Promise<boolean> {
  return transaction(["sessions", "evidence"], "readwrite", async (tx) => {
    const store = tx.objectStore("sessions");
    const row: Session | undefined = await result(store.get(event.sessionId));
    if (!row || row.state !== "recording" || row.captions === "disabled") return false;
    if (row.events >= MAX_CAPTIONS && event.kind === "caption") return false;
    if (event.coverage) row.captions = event.coverage;
    await result(tx.objectStore("evidence").add({ ...event, sequence: row.events }));
    row.events++;
    await result(store.put(row));
    return true;
  });
}

export function finish(id: string, reason?: string, recovered = false): Promise<void> {
  return transaction(["sessions"], "readwrite", async (tx) => {
    const store = tx.objectStore("sessions");
    const row: Session | undefined = await result(store.get(id));
    if (!row || row.state !== "recording") return;
    row.state = reason || !row.chunks ? "interrupted" : "saved";
    row.reason = reason ?? (!row.chunks ? "No audio was saved." : undefined);
    if (recovered) row.recoveredAt = Date.now();
    else row.endedAt = Date.now();
    await result(store.put(row));
  });
}

export function readBundle(id: string): Promise<{ session: Session; chunks: Chunk[]; evidence: Evidence[] }> {
  return transaction(["sessions", "chunks", "evidence"], "readonly", async (tx) => {
    const [session, chunks, evidence] = await Promise.all([
      result(tx.objectStore("sessions").get(id)) as Promise<Session | undefined>,
      result(tx.objectStore("chunks").getAll(forSession(id))) as Promise<Chunk[]>,
      result(tx.objectStore("evidence").getAll(forSession(id))) as Promise<Evidence[]>,
    ]);
    if (!session || session.state === "recording" || !chunks.length || chunks.length !== session.chunks) {
      throw new Error("There is no saved audio to download for this recording.");
    }
    return { session, chunks, evidence };
  });
}

export function deleteSession(id: string): Promise<void> {
  return transaction(["sessions", "chunks", "evidence"], "readwrite", async (tx) => {
    const store = tx.objectStore("sessions");
    const row: Session | undefined = await result(store.get(id));
    if (row?.state === "recording") throw new Error("Stop recording before deleting.");
    await Promise.all([
      result(tx.objectStore("chunks").delete(forSession(id))),
      result(tx.objectStore("evidence").delete(forSession(id))),
      result(store.delete(id)),
    ]);
  });
}
