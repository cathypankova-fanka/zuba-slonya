import React from 'react';
import { keepsakes } from './keepsakes';
import { puzzlePages } from '../data/puzzles';
import './pictures.css';

/** Готовые раскраски: у каждой страницы — последняя, которую закончила Анна. */
const store = keepsakes<string>('pictures');
export const usePictures = store.useAll;
export const blankPage = (page: string) => `/assets/coloring/pages/${page}.webp`;

/** Сохранить раскраску на белом листе. Пустой лист не сохраняется. */
export function keepPicture(page: string, paint: HTMLCanvasElement, line: HTMLImageElement): boolean {
  const { width: w, height: h } = paint;
  const px = paint.getContext('2d')!.getImageData(0, 0, w, h).data;
  let painted = false;
  for (let i = 3; i < px.length && !painted; i += 4) painted = px[i] > 0;
  if (!painted) return false;
  const k = Math.min(1, 520 / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(paint, 0, 0, canvas.width, canvas.height);
  ctx.drawImage(line, 0, 0, canvas.width, canvas.height);
  void store.put(page, canvas.toDataURL('image/jpeg', 0.88));
  return true;
}

const FRAMES = [
  ['#ffd66b', '#d98a1f'], ['#ff9fc6', '#d9457f'], ['#8fd8ff', '#2f86d0'], ['#c9a5ff', '#7c4bd0'], ['#a6e88b', '#4a9f45'], ['#e0a372', '#93552b'],
];
/** У раскрасок и пазлов одна и та же рамка. */
export function Framed({ page }: { page: string }) {
  const src = store.useOne(page);
  const puzzle = puzzlePages.get(page);
  const [light, dark] = FRAMES[[...page].reduce((n, ch) => n + ch.charCodeAt(0), 0) % FRAMES.length];
  return <span className="art-frame" style={{ '--light': light, '--dark': dark } as React.CSSProperties}>
    <img src={puzzle?.src ?? src ?? blankPage(page)} alt="" draggable={false} loading="lazy"
      style={puzzle && {aspectRatio:'1',objectFit:'cover',objectPosition:'top',background:puzzle.hero?.accentBg}} />
  </span>;
}
