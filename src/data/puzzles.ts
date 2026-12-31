import { CHARACTERS, type CharacterItem } from './characters';
import frames from './puzzleFrames.json';

export type Picture = { page: string; name: string; src: string; hero?: CharacterItem };
export const scenes: Picture[] = frames.map(({file}, i) => ({
  page: 'puzzle-' + file.split('.')[0],
  name: 'Пазл № ' + (i + 1),
  src: '/assets/princess/puzzles/' + file,
}));
export const portraits: Picture[] = CHARACTERS.map(hero => ({
  page: 'puzzle-' + hero.id, name: 'Пазл «' + hero.name + '»', src: hero.imageSrc, hero,
}));
export const puzzlePages = new Map([...scenes, ...portraits].map(pic => [pic.page, pic]));
export const counts = [4, 6, 9, 12];

// Only store stable page IDs and piece numbers. The album and house use the original WebPs.
type Save = {
  album: string[];
  count: number;
  current?: { page: string; owner: string; placed: number[] };
};
const key = 'anna.puzzle.v1';
function read(): Save {
  try {
    const {album, count, current}: Save = JSON.parse(localStorage.getItem(key) ?? 'null');
    const pages = Array.from(new Set(album.filter(page => puzzlePages.has(page))));
    const size = counts.includes(count) ? count : 4;
    if (current && puzzlePages.has(current.page) && Array.isArray(current.placed)) {
      const placed = [...new Set(current.placed.filter(i => Number.isInteger(i) && i >= 0 && i < size))];
      if (placed.length && placed.length < size) return {album: pages, count: size, current: {...current, placed}};
    }
    return {album: pages, count: size};
  } catch { return {album: [], count: 4}; }
}

let saved = read();
export const puzzleBook = () => saved;
export function savePuzzle(owner: string, page: string, count: number, placed: number[]) {
  const complete = placed.length === count;
  saved = {
    count,
    album: complete ? [page, ...saved.album.filter(p => p !== page)] : saved.album,
    current: complete ? undefined : {page, owner, placed},
  };
  try { localStorage.setItem(key, JSON.stringify(saved)); } catch { /* Available for this session. */ }
}
