import { buildTShirtPath2D, TSHIRT_SVG_PATH } from './canvasRender';
import { keepsakes } from './keepsakes';

/** Футболки, которые расписала Анна: у каждого героя — последняя. Цвет помнится для рукавов. */
export interface Shirt { color: string; src: string }
export interface ShirtSticker { src: string; x: number; y: number; size: number; rot: number }

const W = 480, H = 640;
// Прямоугольник самой футболки на холсте 480×640.
const CROP = { x: 18, y: 176, w: 444, h: 436 };

const store = keepsakes<Shirt>('shirts');
export const useShirt = store.useOne;
export const shirtOwners = store.ids;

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

  await store.put(id, { color: look.color, src: canvas.toDataURL('image/webp', 0.9) });
}
