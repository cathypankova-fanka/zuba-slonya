import { useSyncExternalStore } from 'react';

/** Работы Анны на этом планшете. Картинки лежат в IndexedDB: в localStorage им тесно. */
const STORES = ['shirts', 'pictures'] as const;

let db: Promise<IDBDatabase> | undefined;
const openDb = () => db ??= new Promise((resolve, reject) => {
  const req = indexedDB.open('anna-town', 2);
  req.onupgradeneeded = () => {
    for (const name of STORES) if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name);
  };
  req.onsuccess = () => {
    // Не мешать другой вкладке перейти на новую версию хранилища.
    req.result.onversionchange = () => { req.result.close(); db = undefined; };
    resolve(req.result);
  };
  req.onerror = () => { db = undefined; reject(req.error); };
});

export function keepsakes<T>(name: typeof STORES[number]) {
  const idsKey = `anna.${name}.v1`;
  let all: ReadonlyMap<string, T> = new Map();
  const listeners = new Set<() => void>();
  const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
  const add = (entries: Iterable<[string, T]>) => { all = new Map([...all, ...entries]); listeners.forEach((fn) => fn()); };

  /** Что уже сделано. Известно сразу, пока картинки ещё загружаются. */
  const ids = (): string[] => {
    const loaded = [...all.keys()];
    try {
      const saved = JSON.parse(localStorage.getItem(idsKey) ?? '[]');
      return Array.isArray(saved) ? [...new Set([...loaded, ...saved])] : loaded;
    } catch { return loaded; }
  };

  const load = async () => {
    const store = (await openDb()).transaction(name).objectStore(name);
    const found: [string, T][] = [];
    await new Promise<void>((resolve, reject) => {
      const req = store.openCursor();
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const cur = req.result;
        if (!cur) { resolve(); return; }
        found.push([String(cur.key), cur.value]);
        cur.continue();
      };
    });
    // Сделанное за время загрузки старым не заменяем.
    add(found.filter(([id]) => !all.has(id)));
  };
  load().catch(() => { /* Без хранилища работы живут до закрытия игры. */ });

  const put = async (id: string, value: T) => {
    add([[id, value]]);
    try {
      const store = (await openDb()).transaction(name, 'readwrite').objectStore(name);
      await new Promise<void>((resolve, reject) => {
        const req = store.put(value, id);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
      localStorage.setItem(idsKey, JSON.stringify(ids()));
    } catch { /* Останется до закрытия игры. */ }
  };
  return { ids, put, useAll: () => useSyncExternalStore(subscribe, () => all), useOne: (id: string) => useSyncExternalStore(subscribe, () => all.get(id)) };
}
