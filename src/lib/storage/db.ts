import { openDB, type IDBPDatabase } from "idb";
import type { Snapshot, StoredDoc } from "@/lib/doc/types";

const DB_NAME = "mdstudio";
/** The database name before the app was renamed. */
const LEGACY_DB_NAME = "mdv";
const DB_VERSION = 1;

interface Schema {
  docs: StoredDoc;
  snapshots: Snapshot;
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function open(name: string) {
  return openDB(name, DB_VERSION, {
    upgrade(database) {
      if (!database.objectStoreNames.contains("docs")) {
        const docs = database.createObjectStore("docs", { keyPath: "id" });
        docs.createIndex("updatedAt", "updatedAt");
      }
      if (!database.objectStoreNames.contains("snapshots")) {
        const snaps = database.createObjectStore("snapshots", { keyPath: "id" });
        snaps.createIndex("docId", "docId");
      }
    },
  });
}

function db() {
  if (!dbPromise) {
    dbPromise = open(DB_NAME).then(async (database) => {
      await migrateLegacy(database);
      return database;
    });
  }
  return dbPromise;
}

/**
 * Documents written before the rename live in a database called "mdv". Copy
 * them across once, so renaming the app never loses someone's work.
 */
async function migrateLegacy(database: IDBPDatabase): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  try {
    if ((await database.count("docs")) > 0) return;

    const existing = await indexedDB.databases?.();
    if (existing && !existing.some((entry) => entry.name === LEGACY_DB_NAME)) {
      return;
    }

    const legacy = await open(LEGACY_DB_NAME);
    const docs = (await legacy.getAll("docs")) as StoredDoc[];
    const snapshots = (await legacy.getAll("snapshots")) as Snapshot[];
    legacy.close();
    if (docs.length === 0 && snapshots.length === 0) return;

    const tx = database.transaction(["docs", "snapshots"], "readwrite");
    for (const doc of docs) tx.objectStore("docs").put(doc);
    for (const snapshot of snapshots) tx.objectStore("snapshots").put(snapshot);
    await tx.done;
  } catch {
    // A failed migration must never stop the app from opening.
  }
}

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function listDocs(): Promise<StoredDoc[]> {
  const database = await db();
  const all = (await database.getAll("docs")) as Schema["docs"][];
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getDoc(id: string): Promise<StoredDoc | undefined> {
  const database = await db();
  return (await database.get("docs", id)) as StoredDoc | undefined;
}

export async function putDoc(doc: StoredDoc): Promise<void> {
  const database = await db();
  await database.put("docs", doc);
}

export async function deleteDoc(id: string): Promise<void> {
  const database = await db();
  await database.delete("docs", id);
  const snaps = await listSnapshots(id);
  await Promise.all(snaps.map((s) => database.delete("snapshots", s.id)));
}

export async function listSnapshots(docId: string): Promise<Snapshot[]> {
  const database = await db();
  const all = (await database.getAllFromIndex(
    "snapshots",
    "docId",
    docId
  )) as Snapshot[];
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

const MAX_SNAPSHOTS = 30;

export async function saveSnapshot(
  docId: string,
  markdown: string,
  label: string
): Promise<void> {
  const database = await db();
  const existing = await listSnapshots(docId);
  if (existing[0]?.markdown === markdown) return;
  await database.put("snapshots", {
    id: newId(),
    docId,
    markdown,
    label,
    createdAt: Date.now(),
  } satisfies Snapshot);

  for (const stale of existing.slice(MAX_SNAPSHOTS - 1)) {
    await database.delete("snapshots", stale.id);
  }
}

export async function deleteSnapshot(id: string): Promise<void> {
  const database = await db();
  await database.delete("snapshots", id);
}
