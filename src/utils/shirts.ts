import { useSyncExternalStore } from 'react';
import { buildTShirtPath2D, TSHIRT_SVG_PATH } from './canvasRender';

/**
 * Футболки, которые расписала Анна: у каждого героя — последняя.
 * Картинки лежат в IndexedDB (в localStorage им тесно), там же помнится цвет для рукавов.
 */
export interface Shirt { color: string; src: string }
export interface ShirtSticker { src: string; x: number; y: number; size: number; rot: number }

const STORE = 'shirts';
const idsKey = 'anna.shirts.v1';
const W = 480, H = 640;
// Прямоугольник самой футболки на холсте 480×640.
const CROP = { x: 18, y: 176, w: 444, h: 436 };

let shirts: ReadonlyMap<string, Shirt> = new Map();
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const useShirt = (id: string) => useSyncExternalStore(subscribe, () => shirts.get(id));

/** Кто уже в футболке. Известно сразу, пока картинки ещё загружаются. */
export function shirtOwners(): string[] {
  const loaded = [...shirts.keys()];
  try {
    const ids = JSON.parse(localStorage.getItem(idsKey) ?? '[]');
    return Array.isArray(ids) ? [...new Set([...loaded, ...ids])] : loaded;
  } catch { return loaded; }
}

function put(entries: Iterable<[string, Shirt]>) {
  shirts = new Map([...shirts, ...entries]);
  listeners.forEach((fn) => fn());
}

let db: Promise<IDBDatabase> | undefined;
const openDb = () => db ??= new Promise((resolve, reject) => {
  const req = indexedDB.open('anna-town', 1);
  req.onupgradeneeded = () => req.result.createObjectStore(STORE);
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

async function load() {
  const store = (await openDb()).transaction(STORE).objectStore(STORE);
  const found: [string, Shirt][] = [];
  await new Promise<void>((resolve, reject) => {
    const req = store.openCursor();
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const cur = req.result;
      if (!cur) { resolve(); return; }
      // Футболку, сделанную за время загрузки, старой не заменяем.
      if (!shirts.has(String(cur.key))) found.push([String(cur.key), cur.value]);
      cur.continue();
    };
  });
  put(found.filter(([id]) => !shirts.has(id)));
}
load().catch(() => { /* Без хранилища футболки живут до закрытия игры. */ });

async function picture(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

export async function keepShirt(id: string, look: { color: string; paint: string; stickers: ShirtSticker[] }) {
  const [paint, ...pics] = await Promise.all([
    look.paint ? picture(look.paint) : null,
    ...look.stickers.map((s) => picture(s.src).catch(() => null)),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = CROP.w; canvas.height = CROP.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.translate(-CROP.x, -CROP.y);
  const outline = buildTShirtPath2D(W, H);
  ctx.save();
  ctx.clip(outline);
  ctx.fillStyle = look.color;
  ctx.fillRect(0, 0, W, H);
  if (paint) ctx.drawImage(paint, 0, 0, W, H);
  look.stickers.forEach((s, i) => {
    const img = pics[i];
    if (!img) return;
    // Как на экране: ширина 22% футболки, высота по пропорциям картинки.
    const w = W * 0.22 * s.size, h = w * ((img.naturalHeight || 1) / (img.naturalWidth || 1));
    ctx.save();
    ctx.translate(s.x * W, s.y * H);
    ctx.rotate(s.rot * Math.PI / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  });
  ctx.restore();
  ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(36,33,29,.3)';
  ctx.stroke(new Path2D(TSHIRT_SVG_PATH));

  const shirt: Shirt = { color: look.color, src: canvas.toDataURL('image/webp', 0.9) };
  put([[id, shirt]]);
  try {
    const store = (await openDb()).transaction(STORE, 'readwrite').objectStore(STORE);
    await new Promise<void>((resolve, reject) => {
      const req = store.put(shirt, id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    localStorage.setItem(idsKey, JSON.stringify(shirtOwners()));
  } catch { /* Останется до закрытия игры. */ }
}
