// A full garage can hold 900 personal bests. Keep the comparatively large
// traces out of the small synchronous store used for split times and options.
let connection;
function database() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const open = window.indexedDB.open("rallye-js", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("ghosts");
      open.onerror = () => reject(open.error);
      open.onblocked = () => reject(new Error("Storage blocked"));
      open.onsuccess = () => {
        const db = open.result;
        db.onversionchange = () => {
          db.close();
          connection = undefined;
        };
        resolve(db);
      };
    }).catch((error) => {
      connection = undefined;
      throw error;
    });
  }
  return connection;
}

function available() {
  try {
    return !!window.indexedDB;
  } catch {
    return false;
  }
}

// Compare in one transaction. Two tabs may finish the same stage in either
// order, and a legacy save must never replace a faster recording.
async function transact(key, entry) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("ghosts", entry ? "readwrite" : "readonly");
    const store = tx.objectStore("ghosts");
    const read = store.get(key);
    let value;
    read.onsuccess = () => {
      value = read.result;
      if (
        entry &&
        (value?.signature !== entry.signature || !(value.time <= entry.time))
      ) {
        store.put(entry, key);
        value = entry;
      }
    };
    tx.oncomplete = () => resolve(value);
    tx.onabort = () => reject(tx.error);
  });
}

function legacySave(key, entry) {
  try {
    window.localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // Denied or exhausted browser storage must not block a finish.
  }
}

export function saveGhost(key, entry) {
  if (!available()) return legacySave(key, entry);
  return transact(key, entry).catch(() => legacySave(key, entry));
}

export function loadGhost(key, signature, decode, receive) {
  let source, legacy;
  try {
    source = window.localStorage.getItem(key);
    if (source) {
      const entry = JSON.parse(source);
      if (entry?.signature === signature) {
        const samples = decode(entry.trace);
        if (samples.length) {
          legacy = { signature, trace: entry.trace, time: samples.at(-1).time };
          receive(samples);
        }
      } else window.localStorage.removeItem(key);
    }
  } catch {
    // IndexedDB may still be available when local storage is disabled.
  }
  if (!available()) return;
  return transact(key, legacy)
    .then((entry) => {
      if (entry?.signature !== signature) return;
      if (!legacy || entry.time < legacy.time) {
        const samples = decode(entry.trace);
        if (!samples.length) return;
        receive(samples);
      }
      // Only retire an old save after the replacement has been committed.
      if (legacy && window.localStorage.getItem(key) === source)
        window.localStorage.removeItem(key);
    })
    .catch(() => {
      /* The old trace remains usable if migration failed. */
    });
}

// A board has a separate best for each fixed weather and light combination.
// Keep this independent from the all-conditions personal ghost.
export async function boardRecording(board, run) {
  if (!available()) return null;
  try {
    const entry = run
      ? { signature: run.signature, time: run.timeMs / 1000, run }
      : undefined;
    return (await transact("event-" + board, entry))?.run ?? null;
  } catch {
    return null;
  }
}
