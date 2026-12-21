import { Brush, Hand, Images, Undo2, X } from 'lucide-react';
import { CafeMenu } from './Cafe';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CharacterItem } from '../data/characters';
import { pickReaction } from '../data/reactions';
import { soundEngine } from '../utils/soundEngine';
import { FeedServe } from './MissionKit';
import { CookScreen, GestureHint, HintKind, LoopScroller, NeedRow, Plate, sparkleBurst, useStepHint } from './CookKit';
import { DoneButton } from './ArtKit';
import { P, useSteps } from './PlayKit';

/**
 * Фруктовые картинки: выбрать картинку → помыть фрукты (тереть под водичкой) → почистить (провести вниз по кожуре) →
 * порезать / разделить на дольки (тук-тук) → выложить на тарелке мордочку как на образце (можно и по-своему).
 */

const F = (n: string) => `/assets/items/play/fa_${n}.webp`;
const STEPS = ['pick', 'wash', 'peel', 'cut', 'arrange', 'serve'] as const;
const VOICES = { pick: 'fa_pick', wash: 'fa_wash', peel: 'fa_peel', cut: 'fa_cut', arrange: 'fa_arrange' };

type FruitId = 'orange' | 'banana' | 'kiwi' | 'apple' | 'strawberry' | 'blueberry' | 'grape';
type PieceId = 'orange_seg' | 'banana_round' | 'kiwi_round' | 'apple_wedge' | 'strawberry_half' | 'blueberry' | 'grape';
const FRUITS: Record<FruitId, { whole: string; peeled?: string; peeledFilter?: string; piece: PieceId; per: number; name: string }> = {
  orange: { whole: F('orange'), peeled: F('orange_peeled'), piece: 'orange_seg', per: 8, name: 'Апельсин' },
  banana: { whole: F('banana'), peeled: F('banana_peeled'), piece: 'banana_round', per: 6, name: 'Банан' },
  kiwi: { whole: F('kiwi'), peeled: F('kiwi'), peeledFilter: 'hue-rotate(55deg) saturate(2.2) brightness(1.25)', piece: 'kiwi_round', per: 4, name: 'Киви' },
  apple: { whole: F('apple'), piece: 'apple_wedge', per: 6, name: 'Яблоко' },
  strawberry: { whole: F('strawberry'), piece: 'strawberry_half', per: 2, name: 'Клубника' },
  blueberry: { whole: P('blueberry'), piece: 'blueberry', per: 1, name: 'Черника' },
  grape: { whole: P('grape'), piece: 'grape', per: 1, name: 'Виноград' },
};
const PIECES: Record<PieceId, { src: string; w: number; name: string; fruit: FruitId }> = {
  orange_seg: { src: F('orange_seg'), w: 0.27, name: 'Долька апельсина', fruit: 'orange' },
  banana_round: { src: F('banana_round'), w: 0.17, name: 'Кружочек банана', fruit: 'banana' },
  kiwi_round: { src: F('kiwi_round'), w: 0.25, name: 'Кружочек киви', fruit: 'kiwi' },
  apple_wedge: { src: F('apple_wedge'), w: 0.28, name: 'Долька яблока', fruit: 'apple' },
  strawberry_half: { src: F('strawberry_half'), w: 0.19, name: 'Половинка клубники', fruit: 'strawberry' },
  blueberry: { src: P('blueberry'), w: 0.11, name: 'Черничка', fruit: 'blueberry' },
  grape: { src: P('grape'), w: 0.13, name: 'Виноградинка', fruit: 'grape' },
};

interface Slot { p: PieceId; x: number; y: number; r?: number; s?: number }
interface Pic { id: string; name: string; slots: Slot[] }
const ring = (p: PieceId, n: number, cx: number, cy: number, rad: number, s = 1, outward = true, from = 0, to = Math.PI * 2): Slot[] =>
  Array.from({ length: n }, (_, i) => {
    const a = from + ((to - from) * i) / (to - from >= Math.PI * 2 - 0.01 ? n : Math.max(1, n - 1));
    return { p, x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad, r: outward ? (a * 180) / Math.PI + 90 : 0, s };
  });
const PICS: Pic[] = [
  { id: 'free', name: 'Своя картинка', slots: [] },
  { id: 'cat', name: 'Котик', slots: [
    { p: 'apple_wedge', x: 0.27, y: 0.2, r: -35 }, { p: 'apple_wedge', x: 0.73, y: 0.2, r: 35, s: 1 },
    { p: 'kiwi_round', x: 0.36, y: 0.42 }, { p: 'kiwi_round', x: 0.64, y: 0.42 },
    { p: 'blueberry', x: 0.36, y: 0.42, s: 0.9 }, { p: 'blueberry', x: 0.64, y: 0.42, s: 0.9 },
    { p: 'strawberry_half', x: 0.5, y: 0.56, r: 180, s: 0.75 },
    { p: 'orange_seg', x: 0.5, y: 0.7, r: 90, s: 0.95 },
    { p: 'banana_round', x: 0.26, y: 0.6, s: 0.8 }, { p: 'banana_round', x: 0.74, y: 0.6, s: 0.8 },
  ] },
  { id: 'sun', name: 'Солнышко', slots: [
    ...ring('orange_seg', 8, 0.5, 0.5, 0.33, 0.9),
    { p: 'banana_round', x: 0.5, y: 0.5, s: 1.8 },
    { p: 'blueberry', x: 0.44, y: 0.46 }, { p: 'blueberry', x: 0.56, y: 0.46 },
    { p: 'strawberry_half', x: 0.5, y: 0.57, r: 180, s: 0.6 },
  ] },
  { id: 'flower', name: 'Цветочек', slots: [
    ...ring('strawberry_half', 6, 0.5, 0.36, 0.15, 1),
    { p: 'kiwi_round', x: 0.5, y: 0.36, s: 0.85 },
    { p: 'banana_round', x: 0.5, y: 0.6, s: 0.75 }, { p: 'banana_round', x: 0.5, y: 0.7, s: 0.75 }, { p: 'banana_round', x: 0.5, y: 0.8, s: 0.75 },
    { p: 'apple_wedge', x: 0.38, y: 0.72, r: -60, s: 0.85 }, { p: 'apple_wedge', x: 0.62, y: 0.76, r: 60, s: 0.85 },
  ] },
  { id: 'owl', name: 'Совушка', slots: [
    { p: 'grape', x: 0.3, y: 0.2 }, { p: 'grape', x: 0.7, y: 0.2 },
    { p: 'kiwi_round', x: 0.37, y: 0.38, s: 1.05 }, { p: 'kiwi_round', x: 0.63, y: 0.38, s: 1.05 },
    { p: 'blueberry', x: 0.37, y: 0.38 }, { p: 'blueberry', x: 0.63, y: 0.38 },
    { p: 'orange_seg', x: 0.5, y: 0.52, r: 90, s: 0.6 },
    { p: 'apple_wedge', x: 0.22, y: 0.62, r: 25, s: 1.1 }, { p: 'apple_wedge', x: 0.78, y: 0.62, r: -25, s: 1.1 },
    { p: 'banana_round', x: 0.43, y: 0.67, s: 0.8 }, { p: 'banana_round', x: 0.57, y: 0.67, s: 0.8 }, { p: 'banana_round', x: 0.5, y: 0.78, s: 0.8 },
  ] },
  { id: 'fish', name: 'Рыбка', slots: [
    { p: 'orange_seg', x: 0.3, y: 0.5, r: 0, s: 1.1 }, { p: 'orange_seg', x: 0.42, y: 0.42, r: 0 }, { p: 'orange_seg', x: 0.42, y: 0.58, r: 0 },
    { p: 'orange_seg', x: 0.54, y: 0.42, r: 0 }, { p: 'orange_seg', x: 0.54, y: 0.58, r: 0 }, { p: 'orange_seg', x: 0.64, y: 0.5, r: 0 },
    { p: 'apple_wedge', x: 0.8, y: 0.42, r: 40 }, { p: 'apple_wedge', x: 0.8, y: 0.58, r: 140 },
    { p: 'blueberry', x: 0.27, y: 0.46 },
    { p: 'grape', x: 0.16, y: 0.32, s: 0.7 }, { p: 'grape', x: 0.12, y: 0.2, s: 0.55 },
  ] },
  { id: 'smile', name: 'Смайлик', slots: [
    ...ring('grape', 5, 0.5, 0.32, 0.26, 0.9, false, Math.PI * 1.15, Math.PI * 1.85),
    { p: 'kiwi_round', x: 0.37, y: 0.42 }, { p: 'kiwi_round', x: 0.63, y: 0.42 },
    { p: 'blueberry', x: 0.37, y: 0.42 }, { p: 'blueberry', x: 0.63, y: 0.42 },
    { p: 'strawberry_half', x: 0.5, y: 0.54, r: 180, s: 0.7 },
    ...ring('orange_seg', 3, 0.5, 0.52, 0.18, 0.75, true, Math.PI * 0.3, Math.PI * 0.7),
  ] },
  { id: 'bunny', name: 'Зайчик', slots: [
    { p: 'apple_wedge', x: 0.4, y: 0.24, r: -80, s: 1.2 }, { p: 'apple_wedge', x: 0.6, y: 0.24, r: 80, s: 1.2 },
    { p: 'banana_round', x: 0.5, y: 0.58, s: 2.6 },
    { p: 'blueberry', x: 0.43, y: 0.53 }, { p: 'blueberry', x: 0.57, y: 0.53 },
    { p: 'strawberry_half', x: 0.5, y: 0.63, r: 180, s: 0.5 },
    { p: 'grape', x: 0.35, y: 0.66, s: 0.7 }, { p: 'grape', x: 0.65, y: 0.66, s: 0.7 },
  ] },
  { id: 'butterfly', name: 'Бабочка', slots: [
    { p: 'kiwi_round', x: 0.32, y: 0.38, s: 1.2 }, { p: 'kiwi_round', x: 0.68, y: 0.38, s: 1.2 },
    { p: 'strawberry_half', x: 0.35, y: 0.66, r: -30, s: 1.1 }, { p: 'strawberry_half', x: 0.65, y: 0.66, r: 30, s: 1.1 },
    { p: 'banana_round', x: 0.5, y: 0.32, s: 0.7 }, { p: 'banana_round', x: 0.5, y: 0.44, s: 0.7 },
    { p: 'banana_round', x: 0.5, y: 0.56, s: 0.7 }, { p: 'banana_round', x: 0.5, y: 0.68, s: 0.7 },
    { p: 'blueberry', x: 0.42, y: 0.17, s: 0.8 }, { p: 'blueberry', x: 0.58, y: 0.17, s: 0.8 },
  ] },
  { id: 'hedgehog', name: 'Ёжик', slots: [
    ...ring('grape', 7, 0.46, 0.58, 0.27, 0.85, false, Math.PI * 1.0, Math.PI * 1.85),
    { p: 'banana_round', x: 0.46, y: 0.6, s: 2.1 },
    { p: 'orange_seg', x: 0.72, y: 0.62, r: 0, s: 0.7 },
    { p: 'blueberry', x: 0.83, y: 0.62, s: 0.8 },
    { p: 'blueberry', x: 0.62, y: 0.55, s: 0.6 },
    { p: 'strawberry_half', x: 0.3, y: 0.82, r: 0, s: 0.55 },
  ] },
  { id: 'ladybug', name: 'Божья коровка', slots: [
    { p: 'strawberry_half', x: 0.4, y: 0.57, r: -90, s: 1.7 }, { p: 'strawberry_half', x: 0.6, y: 0.57, r: 90, s: 1.7 },
    { p: 'grape', x: 0.5, y: 0.3, s: 1.5 },
    { p: 'blueberry', x: 0.4, y: 0.5 }, { p: 'blueberry', x: 0.6, y: 0.5 }, { p: 'blueberry', x: 0.42, y: 0.66 }, { p: 'blueberry', x: 0.58, y: 0.66 },
    { p: 'banana_round', x: 0.4, y: 0.15, s: 0.5 }, { p: 'banana_round', x: 0.6, y: 0.15, s: 0.5 },
  ] },
  { id: 'turtle', name: 'Черепашка', slots: [
    { p: 'kiwi_round', x: 0.5, y: 0.52, s: 1.6 },
    ...ring('grape', 8, 0.5, 0.52, 0.24, 0.8),
    { p: 'banana_round', x: 0.5, y: 0.18, s: 1.1 },
    { p: 'blueberry', x: 0.45, y: 0.16, s: 0.5 }, { p: 'blueberry', x: 0.55, y: 0.16, s: 0.5 },
    { p: 'apple_wedge', x: 0.24, y: 0.34, r: -45, s: 0.6 }, { p: 'apple_wedge', x: 0.76, y: 0.34, r: 45, s: 0.6 },
    { p: 'apple_wedge', x: 0.24, y: 0.72, r: -135, s: 0.6 }, { p: 'apple_wedge', x: 0.76, y: 0.72, r: 135, s: 0.6 },
  ] },
  { id: 'caterpillar', name: 'Гусеница', slots: [
    { p: 'kiwi_round', x: 0.18, y: 0.62 }, { p: 'kiwi_round', x: 0.32, y: 0.55 }, { p: 'kiwi_round', x: 0.46, y: 0.62 },
    { p: 'kiwi_round', x: 0.6, y: 0.55 },
    { p: 'orange_seg', x: 0.76, y: 0.46, r: 0, s: 1.05 },
    { p: 'blueberry', x: 0.74, y: 0.42, s: 0.6 }, { p: 'blueberry', x: 0.82, y: 0.42, s: 0.6 },
    { p: 'strawberry_half', x: 0.78, y: 0.27, r: 0, s: 0.45 },
    { p: 'grape', x: 0.18, y: 0.76, s: 0.5 }, { p: 'grape', x: 0.32, y: 0.69, s: 0.5 }, { p: 'grape', x: 0.46, y: 0.76, s: 0.5 }, { p: 'grape', x: 0.6, y: 0.69, s: 0.5 },
  ] },
  { id: 'rainbow', name: 'Радуга', slots: [
    ...ring('strawberry_half', 7, 0.5, 0.7, 0.37, 0.72, true, Math.PI * 1.02, Math.PI * 1.98),
    ...ring('orange_seg', 6, 0.5, 0.7, 0.26, 0.62, true, Math.PI * 1.05, Math.PI * 1.95),
    ...ring('banana_round', 5, 0.5, 0.7, 0.16, 0.62, false, Math.PI * 1.08, Math.PI * 1.92),
    { p: 'grape', x: 0.14, y: 0.74 }, { p: 'grape', x: 0.22, y: 0.76 }, { p: 'grape', x: 0.78, y: 0.76 }, { p: 'grape', x: 0.86, y: 0.74 },
  ] },
  { id: 'bear', name: 'Мишка', slots: [
    { p: 'banana_round', x: 0.3, y: 0.24, s: 1.3 }, { p: 'banana_round', x: 0.7, y: 0.24, s: 1.3 },
    ...ring('orange_seg', 8, 0.5, 0.52, 0.2, 0.8),
    { p: 'blueberry', x: 0.42, y: 0.46 }, { p: 'blueberry', x: 0.58, y: 0.46 },
    { p: 'banana_round', x: 0.5, y: 0.58, s: 1.1 },
    { p: 'grape', x: 0.5, y: 0.55, s: 0.6 },
  ] },
];

/** какие фрукты нужны для картинки (сколько штук) */
const fruitsFor = (pic: Pic) => {
  const cnt: Partial<Record<FruitId, number>> = {};
  pic.slots.forEach((s) => { const f = PIECES[s.p].fruit; cnt[f] = (cnt[f] ?? 0) + 1; });
  return (Object.keys(cnt) as FruitId[]).map((f) => ({ f, pieces: cnt[f]!, n: Math.ceil(cnt[f]! / FRUITS[f].per) }));
};

interface Placed { p: PieceId; x: number; y: number; r: number; s: number; slot?: number }

const albumKey='anna.fruit.gallery.v1';
function readGallery():Placed[][]{
  try{
    const saved=JSON.parse(localStorage.getItem(albumKey)??'[]');
    return saved.filter((page:Placed[])=>Array.isArray(page)&&page.length>0&&page.length<=80&&
      page.every(q=>q&&Object.hasOwn(PIECES,q.p)&&[q.x,q.y,q.r,q.s].every(Number.isFinite))).slice(0,6);
  }catch{return []}
}

/** тарелка с кусочками (ghost — бледный образец) */
const FruitPlate: React.FC<{ size: string; placed: Placed[]; ghost?: Slot[]; boxRef?: React.Ref<HTMLDivElement>; onGrab?: (i: number, e: React.PointerEvent) => void; dragging?: number | null }> = ({ size, placed, ghost, boxRef, onGrab, dragging }) => (
  <div ref={boxRef} className="relative shrink-0 rounded-full" style={{ width: size, height: size, background: 'radial-gradient(circle at 50% 45%, #FFFEF8 0 52%, #F5E7D1 55%, #FFFDF7 59%, #FFF 62%, #81DBD4 63%, #35AAA7 65%, #FFFBEF 66%, #D7B997 71%)', boxShadow: '0 .5vmin #dfc5a5,0 1vmin 1.5vmin #703a184a' }}>
    {ghost?.map((g, i) => (
      <img key={`g${i}`} src={PIECES[g.p].src} alt="" draggable={false} className="absolute pointer-events-none"
        style={{ left: `${g.x * 100}%`, top: `${g.y * 100}%`, width: `${PIECES[g.p].w * (g.s ?? 1) * 100}%`, transform: `translate(-50%,-50%) rotate(${g.r ?? 0}deg)`, opacity: 0.22, filter: 'grayscale(.4)' }} />
    ))}
    {placed.map((q, i) => (
      <span key={i} className={`absolute ${onGrab ? 'cursor-grab touch-none' : 'pointer-events-none'}`} onPointerDown={onGrab ? (e) => onGrab(i, e) : undefined}
        style={{ left: `${q.x * 100}%`, top: `${q.y * 100}%`, width: `${PIECES[q.p].w * q.s * 100}%`, transform: `translate(-50%,-50%) rotate(${q.r}deg) scale(${dragging === i ? 1.18 : 1})`, transition: dragging === i ? 'none' : 'transform .15s', zIndex: dragging === i ? 10 : q.p === 'blueberry' ? 3 : q.p === 'kiwi_round' || q.p === 'banana_round' ? 2 : 1 }}>
        <img src={PIECES[q.p].src} alt="" draggable={false} className="block w-full animate-pop-in" style={{ filter: 'drop-shadow(0 3px 2px rgba(0,0,0,.25))' }} />
      </span>
    ))}
  </div>
);

const picPlaced = (pic: Pic): Placed[] => pic.slots.map((s) => ({ p: s.p, x: s.x, y: s.y, r: s.r ?? 0, s: s.s ?? 1 }));

export const FruitArtMission: React.FC<{ character: CharacterItem; soundEnabled: boolean }> = ({ character, soundEnabled }) => {
  const { idx, step, doneFx, next, setIdx, restart: restartSteps } = useSteps(STEPS, soundEnabled, VOICES);
  const [pic, setPic] = useState<Pic>(PICS[0]);
  const free = pic.id === 'free';
  const need = useMemo(() => fruitsFor(pic), [pic]);
  const [dirt, setDirt] = useState<Record<string, number>>({});
  const [peelIdx, setPeelIdx] = useState(0);
  const [strokes, setStrokes] = useState(0);
  const [strips, setStrips] = useState<number[]>([]);
  const [cutIdx, setCutIdx] = useState(0);
  const [chops, setChops] = useState(0);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [gallery,setGallery]=useState(readGallery);
  const [albumOpen,setAlbumOpen]=useState(false);
  const [brush,setBrush]=useState<PieceId|null>(null);
  const history=useRef<Placed[][]>([]);
  const remember=()=>{history.current=[...history.current.slice(-39),placed]};
  const line=useRef<{id:number;last:Placed|null;count:number;initial:number}|null>(null);
  const [portrait,setPortrait]=useState(()=>matchMedia('(orientation: portrait)').matches);
  useEffect(()=>{
    const resize=()=>setPortrait(matchMedia('(orientation: portrait)').matches);
    window.addEventListener('resize',resize);
    return ()=>window.removeEventListener('resize',resize);
  },[]);
  const [bubbles, setBubbles] = useState<{ id: number; x: number; y: number }[]>([]);
  const [servedKey, setServedKey] = useState(0);
  const reaction = useMemo(() => pickReaction('cake', character.id), [servedKey, character.id]);
  const basinRef = useRef<HTMLDivElement>(null);
  const fruitRef = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);
  const plateEls = useRef<Record<string, HTMLButtonElement | null>>({});
  const swipe = useRef<number | null>(null);
  const bid = useRef(0);

  // фрукты по одному (каждый экземпляр)
  const items = useMemo(() => need.flatMap(({ f, n }) => Array.from({ length: n }, (_, k) => `${f}#${k}`)), [need]);
  const toPeel = useMemo(() => items.filter((it) => FRUITS[it.split('#')[0] as FruitId].peeled), [items]);
  const toCut = useMemo(() => items.filter((it) => { const f = it.split('#')[0] as FruitId; return f !== 'blueberry' && f !== 'grape'; }), [items]);

  useEffect(() => { if (step === 'serve') setServedKey((k) => k + 1); }, [step]);
  useEffect(() => { if (step === 'wash') setDirt(Object.fromEntries(items.map((it) => [it, 1]))); }, [step, items]);
  // пропускаем шаги, если чистить/резать нечего
  useEffect(() => { if (step === 'peel' && toPeel.length === 0 && !doneFx) next(); }, [step, toPeel.length, doneFx, next]);

  const restart = () => { setBrush(null);history.current=[];setDirt({}); setPeelIdx(0); setStrokes(0); setStrips([]); setCutIdx(0); setChops(0); setPlaced([]); restartSteps(); };

  // ---------- мыть ----------
  const washMove = (e: React.PointerEvent) => {
    if (step !== 'wash' || doneFx || e.buttons === 0 && e.pointerType === 'mouse') return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-fruit]') as HTMLElement | null;
    const r = basinRef.current?.getBoundingClientRect();
    if (r && Math.random() < 0.35) {
      const b = { id: bid.current++, x: e.clientX - r.left, y: e.clientY - r.top };
      setBubbles((bs) => [...bs.slice(-14), b]);
    }
    if (!el) return;
    const key = el.dataset.fruit!;
    setDirt((d) => {
      if ((d[key] ?? 0) <= 0) return d;
      const nv = Math.max(0, (d[key] ?? 1) - 0.045);
      if (nv === 0) { const rr = el.getBoundingClientRect(); sparkleBurst(rr.left + rr.width / 2, rr.top + rr.height / 2, 12); soundEngine.playGameOk(soundEnabled); }
      else if (Math.random() < 0.15) soundEngine.playGamePop(soundEnabled, 2);
      const nd = { ...d, [key]: nv };
      if (Object.values(nd).every((v) => v <= 0)) window.setTimeout(() => next(), 600);
      return nd;
    });
  };

  // ---------- чистить: каждое движение вниз снимает одну полоску кожуры (там, где ведёшь пальцем) ----------
  const peelN = (f?: FruitId) => (f === 'kiwi' ? 4 : 5);
  const peelDown = (e: React.PointerEvent) => { swipe.current = e.clientY; };
  const peelMove = (e: React.PointerEvent) => {
    if (step !== 'peel' || doneFx || swipe.current == null) return;
    const f = toPeel[peelIdx]?.split('#')[0] as FruitId | undefined;
    const N = peelN(f);
    if (strips.length >= N) return;
    if (e.clientY - swipe.current > 40) {
      swipe.current = null;
      const r = fruitRef.current?.getBoundingClientRect();
      let k = r ? Math.min(N - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * N))) : 0;
      if (strips.includes(k)) { // эта полоска уже снята — берём ближайшую
        const rest = Array.from({ length: N }, (_, i) => i).filter((i) => !strips.includes(i));
        k = rest.sort((a, b) => Math.abs(a - k) - Math.abs(b - k))[0];
      }
      const ns = [...strips, k];
      setStrips(ns);
      setStrokes(ns.length);
      soundEngine.playGamePop(soundEnabled, 2 + ns.length);
      if (ns.length >= N) {
        if (r) sparkleBurst(r.left + r.width / 2, r.top + r.height / 2, 16);
        soundEngine.playGameOk(soundEnabled);
        window.setTimeout(() => {
          if (peelIdx + 1 >= toPeel.length) next();
          else { setPeelIdx((i) => i + 1); setStrokes(0); setStrips([]); }
        }, 900);
      }
    }
  };

  // ---------- резать: тук-тук ----------
  const CHOPS = 3;
  const chop = () => {
    if (step !== 'cut' || doneFx || chops >= CHOPS) return;
    const n = chops + 1;
    setChops(n);
    soundEngine.playClack(soundEnabled, 6 + n * 2);
    if (n >= CHOPS) {
      const r = fruitRef.current?.getBoundingClientRect();
      if (r) sparkleBurst(r.left + r.width / 2, r.top + r.height / 2, 14);
      soundEngine.playGameOk(soundEnabled);
      window.setTimeout(() => {
        if (cutIdx + 1 >= toCut.length) next();
        else { setCutIdx((i) => i + 1); setChops(0); }
      }, 1100);
    }
  };

  // ---------- выкладывать ----------
  const filled = new Set(placed.map((q) => q.slot).filter((s) => s !== undefined));
  const left = (p: PieceId) => free ? 80 - placed.length : pic.slots.filter((s) => s.p === p).length + 4 - placed.filter((q) => q.p === p).length; // +4 запасных — можно и своё
  const put = (p: PieceId, at?: { x: number; y: number }) => {
    if (doneFx || moving!==null || line.current || left(p) <= 0) return;
    let best = -1, bd = at ? 0.16 : Infinity;
    pic.slots.forEach((s, i) => {
      if (s.p !== p || filled.has(i)) return;
      const d = at ? Math.hypot(s.x - at.x, s.y - at.y) : i;
      if (d < bd) { bd = d; best = i; }
    });
    const slot = best >= 0 ? pic.slots[best] : null;
    const q: Placed = slot
      ? { p, x: slot.x, y: slot.y, r: slot.r ?? 0, s: slot.s ?? 1, slot: best }
      : { p, x: at?.x ?? 0.3 + Math.random() * 0.4, y: at?.y ?? 0.3 + Math.random() * 0.4, r: Math.random() * 360, s: 1 };
    soundEngine.playGamePop(soundEnabled, 4 + (placed.length % 5));
    remember();
    setPlaced((pl) => [...pl, q]);
  };
  const dropAt = (p: PieceId) => (cx: number, cy: number) => {
    const r = plateRef.current?.getBoundingClientRect();
    if (!r) return put(p);
    const x = (cx - r.left) / r.width, y = (cy - r.top) / r.height;
    if (Math.hypot(x - 0.5, y - 0.5) > 0.5) return;
    put(p, { x, y });
  };
  // уже положенный кусочек можно двигать по тарелке; утащил за край — вернулся на полочку
  const [moving, setMoving] = useState<number | null>(null);
  const grabStart = useRef({ x: 0, y: 0 });
  const grab = (i: number, e: React.PointerEvent) => {
    if (step !== 'arrange' || doneFx || brush || !e.isPrimary) return;
    remember();
    e.preventDefault();
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
    grabStart.current = { x: e.clientX, y: e.clientY };
    setMoving(i);
    setPlaced((pl) => pl.map((q, k) => (k === i ? { ...q, slot: undefined } : q)));
  };
  const plateXY = (e: React.PointerEvent) => {
    const r = plateRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  // Sample by distance, so a fast swipe and a slow one leave the same trail.
  const draw=(e:React.PointerEvent)=>{
    const stroke=line.current;
    if(!brush||!stroke||stroke.id!==e.pointerId||doneFx)return;
    const {x,y}=plateXY(e);
    if(Math.hypot(x-.5,y-.5)>.411){stroke.last=null;return}
    const gap=Math.min(.115,PIECES[brush].w*.84);
    const start=stroke.last;
    const distance=start?Math.hypot(x-start.x,y-start.y):0;
    const count=Math.min(80-stroke.count,start?Math.floor(distance/gap):1);
    if(count<=0)return;
    const dots=Array.from({length:count},(_,i)=>({
      p:brush, r:start?Math.atan2(y-start.y,x-start.x)*180/Math.PI:0,
      s:gap/PIECES[brush].w,
      x:start?start.x+(x-start.x)*(i+1)*gap/distance:x,
      y:start?start.y+(y-start.y)*(i+1)*gap/distance:y
    }));
    if(stroke.count===stroke.initial)remember();
    stroke.last=dots[dots.length-1];
    stroke.count+=dots.length;
    setPlaced(old=>old.concat(dots));
    soundEngine.playGamePop(soundEnabled,3+stroke.count%6);
  };

  const beginLine=(e:React.PointerEvent)=>{
    if(!brush||!e.isPrimary||doneFx)return;
    e.currentTarget.setPointerCapture(e.pointerId);
    line.current={id:e.pointerId,last:null,count:placed.length,initial:placed.length};
    draw(e);
  };
  const moveGrab = (e: React.PointerEvent) => {
    if (moving == null || !e.isPrimary) return;
    const { x, y } = plateXY(e);
    setPlaced((pl) => pl.map((q, k) => (k === moving ? { ...q, x, y } : q)));
  };
  const dropGrab = (e: React.PointerEvent) => {
    if (moving == null || !e.isPrimary) return;
    const i = moving; setMoving(null);
    if (free && Math.hypot(e.clientX - grabStart.current.x, e.clientY - grabStart.current.y) < 8) {
      setPlaced(pl => pl.map((q, k) => k === i ? { ...q, r: q.r + 45 } : q));
      soundEngine.playGameFlip(soundEnabled);
      return;
    }
    const { x, y } = plateXY(e);
    if (Math.hypot(x - 0.5, y - 0.5) > 0.55) { // за край — убираем обратно
      soundEngine.playGamePop(soundEnabled, 1);
      setPlaced((pl) => pl.filter((_, k) => k !== i));
      return;
    }
    setPlaced((pl) => {
      const q = pl[i];
      const taken = new Set(pl.map((z, k) => (k === i ? undefined : z.slot)).filter((v) => v !== undefined));
      let best = -1, bd = 0.16;
      pic.slots.forEach((sl, k) => { if (sl.p === q.p && !taken.has(k)) { const d = Math.hypot(sl.x - x, sl.y - y); if (d < bd) { bd = d; best = k; } } });
      const sl = best >= 0 ? pic.slots[best] : null;
      soundEngine.playGamePop(soundEnabled, 5);
      return pl.map((z, k) => (k === i ? (sl ? { ...z, x: sl.x, y: sl.y, r: sl.r ?? 0, s: sl.s ?? 1, slot: best } : { ...z, x, y }) : z));
    });
  };
  const canServe = free ? placed.length > 0 : filled.size >= Math.ceil(pic.slots.length * 0.6);
  const allFilled = free ? placed.length > 0 : filled.size >= pic.slots.length;
  const finish = () => {
    if (doneFx || !canServe || moving!==null || line.current) return;
    const image=placed.map(({p,x,y,r,s})=>({p,x,y,r,s}));
    const saved=[image,...gallery.filter(page=>JSON.stringify(page)!==JSON.stringify(image))].slice(0,6);
    setGallery(saved);
    try{localStorage.setItem(albumKey,JSON.stringify(saved))}catch{/* keep session gallery */}
    if (free) {
      soundEngine.playGameOk(soundEnabled);
      setIdx(STEPS.indexOf('serve'));
    } else next('fa_ok');
  };

  // ---------- подсказки ----------
  const pieceTypes = useMemo(() => free ? Object.keys(PIECES) as PieceId[] : Array.from(new Set(pic.slots.map((s) => s.p))), [pic, free]);
  const nextSlot = pic.slots.findIndex((_, i) => !filled.has(i));
  const showGesture = useStepHint(`${step}-${peelIdx}-${cutIdx}`, 2600, 7000, step !== 'pick' && step !== 'serve' && !doneFx);
  let hintKind: HintKind = 'rub';
  let hintTarget: React.RefObject<Element | null> = basinRef;
  let hintItem: string | undefined;
  const fromRef = useRef<Element | null>(null);
  fromRef.current = null;
  if (step === 'peel') { hintKind = 'swipe'; hintTarget = fruitRef; }
  else if (step === 'cut') { hintKind = 'tap'; hintTarget = fruitRef; }
  else if (step === 'arrange') {
    if (brush && !placed.length) {hintKind='circle';hintTarget=plateRef;}
    else if (free && !placed.length) {
      hintKind = 'drag'; hintTarget = plateRef; hintItem = PIECES.kiwi_round.src; fromRef.current = plateEls.current.kiwi_round ?? null;
    } else if (allFilled) { hintKind = 'tap'; hintTarget = doneRef; }
    else if (nextSlot >= 0) { hintKind = 'drag'; hintTarget = plateRef; hintItem = PIECES[pic.slots[nextSlot].p].src; fromRef.current = plateEls.current[pic.slots[nextSlot].p] ?? null; }
  }


  const PLATE = portrait ? 'min(88vw, 47vh, 560px)' : 'min(57vmin, 560px)';
  const BIG = portrait ? 'min(62vw, 34vh, 380px)' : 'min(44vmin, 380px)';

  const tray = step === 'arrange' ? <LoopScroller>{pieceTypes.map((p) => (
    <Plate key={p} src={PIECES[p].src} label={PIECES[p].name} plateRef={(el) => { plateEls.current[p] = el; }}
      target={plateRef} selected={brush===p} onPick={() => {
        if(line.current)return;
        if(brush){setBrush(p);soundEngine.playGamePop(soundEnabled,5)}
        else put(p);
      }} onDrop={(x,y)=>{if(line.current)return;if(brush)setBrush(p);dropAt(p)(x,y)}} badge={free ? undefined : Math.max(0, left(p))} dim={left(p) <= 0} />
  ))}</LoopScroller> : step === 'cut' || step === 'peel' ? <div className="h-[min(14vmin,110px)]" aria-hidden /> : undefined;

  const cur = step === 'peel' ? toPeel[peelIdx] : step === 'cut' ? toCut[cutIdx] : undefined;
  const curF = cur ? (cur.split('#')[0] as FruitId) : undefined;
  const fruitImg = (f: FruitId, peeled: boolean, extra?: React.CSSProperties) => (
    <img src={peeled && FRUITS[f].peeled ? FRUITS[f].peeled! : FRUITS[f].whole} alt="" draggable={false} className="w-full h-full object-contain pointer-events-none"
      style={{ filter: peeled && FRUITS[f].peeledFilter ? FRUITS[f].peeledFilter : undefined, ...extra }} />
  );

  return (
    <CookScreen kitchen="beach" stepKey={step} stepIdx={idx} total={STEPS.length} done={doneFx} trayLoop={step === 'arrange'}
      recipe={!free && step !== 'pick' && step !== 'serve' ? <div className="w-[86%]"><FruitPlate size="100%" placed={picPlaced(pic)} /></div> : undefined}
      tray={tray}>
      {step === 'pick' && (
        <CafeMenu character={character} soundEnabled={soundEnabled} className={`grid ${portrait ? 'grid-cols-3' : 'grid-cols-5 pr-[min(15vmin,140px)]'} gap-[2vmin] px-3 max-h-full overflow-y-auto py-2`}>
          {PICS.map((p) => (
            <button key={p.id} type="button" aria-label={p.name} onClick={() => { if (doneFx) return; setPic(p);
                if (p.id === 'free') { setIdx(STEPS.indexOf('arrange')); soundEngine.playStickerChime(soundEnabled); }
                else next(); }}
              className="relative rounded-full p-[1.2vmin] active:scale-95 transition-transform flex justify-center">
              {p.id === 'free' && <img src="/assets/items/accessories/magic_wand.webp" alt="" className="absolute w-[67%] self-center z-10 animate-[gentle-float_2s_ease-in-out_infinite]" />}
              <FruitPlate size={portrait ? 'min(26vw, 14vh)' : 'min(17vmin, 160px)'} placed={picPlaced(p)} />
            </button>
          ))}
        </CafeMenu>
      )}

      {step==='pick'&&<>
        <button aria-label="Рисовать фруктами" className="fruit-shortcut cafe-control absolute bottom-[26%] left-[3%] portrait:bottom-[21%]"
          onClick={()=>{
            setPic(PICS[0]);setBrush('blueberry');setIdx(STEPS.indexOf('arrange'));
            soundEngine.playStickerChime(soundEnabled);
          }}><Brush/></button>
      </>}
      {step==='pick'&&gallery.length>0&&<>
        <button aria-label="Мои фруктовые картинки" className="fruit-shortcut cafe-control absolute bottom-[26%] right-[3%] portrait:bottom-[21%]" onClick={()=>setAlbumOpen(true)}><Images/></button>
        {albumOpen&&<div className="absolute inset-0 z-30 bg-purple-950/60 backdrop-blur-md grid place-items-center" onClick={()=>setAlbumOpen(false)}>
          <button aria-label="Закрыть альбом" className="cafe-control absolute top-[3%] right-[4%]"><X/></button>
          <div className="flex flex-wrap justify-center max-w-[91vw] portrait:max-w-[85vw] gap-[3vmin]">
            {gallery.map((image,i)=><button key={i} aria-label={'Дорисовать '+(i+1)} onClick={()=>{
              setPic(PICS[0]);setPlaced(image);setBrush(null);history.current=[];
              setAlbumOpen(false);setIdx(STEPS.indexOf('arrange'));soundEngine.playStickerChime(soundEnabled);
            }}><FruitPlate size={portrait?'min(38vw,23vh)':'min(26vw,32vh)'} placed={image}/></button>)}
          </div>
        </div>}
      </>}

      {step === 'wash' && (
        <div className="flex flex-col items-center gap-[3vmin]">
          <NeedRow items={items.map((it) => ({ key: it, src: FRUITS[it.split('#')[0] as FruitId].whole, done: (dirt[it] ?? 1) <= 0 }))} />
          <div ref={basinRef} onPointerMove={washMove} onPointerDown={washMove} className="relative rounded-[2.5rem] overflow-hidden" style={{ width: portrait ? 'min(90vw, 520px)' : 'min(80vmin, 620px)', aspectRatio: '1.5', background: 'linear-gradient(#BAE6FD, #38BDF8 70%, #0EA5E9)', boxShadow: 'inset 0 10px 20px rgba(255,255,255,.6), 0 14px 26px rgba(0,0,0,.25)', touchAction: 'none' }}>
            {/* струя воды из крана */}
            <div className="absolute left-1/2 -translate-x-1/2 top-0 w-[8%] h-full pointer-events-none" style={{ background: 'linear-gradient(rgba(255,255,255,.75), rgba(255,255,255,.1))', animation: 'drip .6s linear infinite' }} />
            <div className="absolute inset-[6%] flex flex-wrap items-center justify-center gap-[3%]">
              {items.map((it) => {
                const f = it.split('#')[0] as FruitId;
                const d = dirt[it] ?? 1;
                const small = f === 'blueberry' || f === 'grape';
                return (
                  <div key={it} data-fruit={it} className={`relative ${d <= 0 ? 'animate-[wiggle_0.4s]' : ''}`} style={{ width: small ? '15%' : '24%', aspectRatio: '1' }}>
                    {fruitImg(f, false)}
                    {/* грязь пятнышками */}
                    {[0, 1, 2, 3].map((k) => <span key={k} className="absolute rounded-full pointer-events-none" style={{ left: `${18 + (k * 23) % 60}%`, top: `${20 + (k * 31) % 55}%`, width: '26%', height: '22%', background: 'radial-gradient(circle, rgba(120,72,30,.85), rgba(120,72,30,0) 70%)', opacity: d }} />)}
                    {d <= 0 && <span className="absolute -top-1 -right-1 text-[min(5vmin,24px)]">✨</span>}
                  </div>
                );
              })}
            </div>
            {bubbles.map((b) => <span key={b.id} className="absolute rounded-full border-2 border-white bg-white/50 pointer-events-none" style={{ left: b.x, top: b.y, width: 18, height: 18, transform: 'translate(-50%,-50%)', animation: 'bubble-pop .7s ease-out forwards' }} />)}
          </div>
        </div>
      )}

      {step === 'peel' && curF && (
        <div className="flex flex-col items-center gap-[3vmin]">
          <NeedRow items={toPeel.map((it, i) => ({ key: it, src: FRUITS[it.split('#')[0] as FruitId].whole, done: i < peelIdx || (i === peelIdx && strokes >= peelN(FRUITS[it.split('#')[0] as FruitId] ? (it.split('#')[0] as FruitId) : undefined)), now: i === peelIdx }))} />
          <div ref={fruitRef} key={cur} onPointerDown={peelDown} onPointerMove={peelMove} onPointerUp={() => { swipe.current = null; }}
            className="relative animate-pop-in" style={{ width: BIG, height: BIG, touchAction: 'none' }}>
            {/* под кожурой — очищенный фрукт */}
            {fruitImg(curF, true)}
            {/* кожура полосками: снятые улетают вниз */}
            {Array.from({ length: peelN(curF) }).map((_, k) => {
              const N = peelN(curF), off = strips.includes(k);
              return (
                <div key={k} className="absolute inset-0 pointer-events-none" style={{
                  clipPath: `inset(0 ${100 - ((k + 1) / N) * 100}% 0 ${(k / N) * 100}%)`,
                  transform: off ? `translateY(70%) rotate(${k % 2 ? 22 : -22}deg)` : 'none', opacity: off ? 0 : 1,
                  transition: 'transform .8s cubic-bezier(.5,0,.8,.6), opacity .8s ease-in', transformOrigin: '50% 0%',
                }}>
                  {fruitImg(curF, false)}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {step === 'cut' && curF && (
        <div className="flex flex-col items-center gap-[3vmin]">
          <NeedRow items={toCut.map((it, i) => ({ key: it, src: PIECES[FRUITS[it.split('#')[0] as FruitId].piece].src, done: i < cutIdx || (i === cutIdx && chops >= CHOPS), now: i === cutIdx }))} />
          {/* разделочная доска */}
          <div className="relative rounded-[2rem] flex items-center justify-center" style={{ width: portrait ? 'min(88vw, 480px)' : 'min(70vmin, 560px)', aspectRatio: '1.4', background: 'linear-gradient(#E7B984, #C98B4F)', boxShadow: 'inset 0 -8px 0 rgba(0,0,0,.12), 0 14px 22px rgba(0,0,0,.25)' }}>
            <div ref={fruitRef} key={cur} onPointerDown={(e) => { e.preventDefault(); chop(); }} className="relative w-[55%] aspect-square cursor-pointer touch-none animate-pop-in">
              {chops < CHOPS && (
                <>
                  {fruitImg(curF, true, { clipPath: `inset(0 ${chops * 20}% 0 0)` })}
                  <span key={chops} className="absolute -top-[26%] text-[min(16vmin,110px)] pointer-events-none" style={{ right: `${chops * 20 - 8}%`, animation: chops ? 'chop-hit .3s ease-out' : undefined }}>🔪</span>
                </>
              )}
              {/* кусочки разлетаются веером */}
              {chops > 0 && Array.from({ length: chops >= CHOPS ? Math.min(FRUITS[curF].per, 8) : chops * 2 }).map((_, k, arr) => {
                const a = (k / Math.max(1, arr.length)) * Math.PI * 2;
                const rad = chops >= CHOPS ? 34 : 14;
                return <img key={k} src={PIECES[FRUITS[curF].piece].src} alt="" className="absolute pointer-events-none" style={{ left: `${50 + Math.cos(a) * rad}%`, top: `${50 + Math.sin(a) * rad}%`, width: `${PIECES[FRUITS[curF].piece].w * 170}%`, transform: `translate(-50%,-50%) rotate(${(a * 180) / Math.PI + 90}deg)`, transition: 'all .5s cubic-bezier(.3,1.4,.5,1)', filter: 'drop-shadow(0 3px 2px rgba(0,0,0,.25))' }} />;
              })}
            </div>
          </div>
        </div>
      )}

      {step === 'arrange' && (
        <div className="flex items-center gap-[3vmin] portrait:flex-col">
          <div data-fruit-canvas className="touch-none relative" onPointerDown={beginLine}
            onPointerMove={brush?draw:moveGrab}
            onPointerUp={e=>{if(!e.isPrimary)return;if(brush){if(line.current?.id===e.pointerId)line.current=null}else dropGrab(e)}}
            onPointerCancel={e=>{if(!e.isPrimary)return;line.current=null;if(moving!==null){setPlaced(history.current.pop()??placed);setMoving(null)}}}>
            <FruitPlate size={PLATE} placed={placed} ghost={pic.slots.filter((_, i) => !filled.has(i))} boxRef={plateRef} onGrab={grab} dragging={moving} />
          </div>
          <div className="flex items-center gap-[3vmin] landscape:flex-col landscape:min-h-[28vmin] portrait:min-w-[28vmin] justify-center">
            {free&&<button type="button" className="cafe-control relative" aria-label="Фруктовая кисть" aria-pressed={!!brush}
              style={brush?{background:'linear-gradient(#9affed,#33d5ce)',color:'#126782'}:undefined}
              onClick={()=>{
                if(moving!==null||line.current)return;
                setBrush(brush?null:'blueberry');soundEngine.playStickerChime(soundEnabled);
              }}>
              {brush?<Hand/>:<Brush/>}
              <img alt="" className="absolute -bottom-[10%] -right-[13%] w-[52%] pointer-events-none" src={PIECES[brush??'blueberry'].src}/>
            </button>}
            {history.current.length>0&&<button type="button" aria-label="Отменить действие" className="cafe-control" onClick={()=>{
              if(moving===null&&!line.current&&!doneFx){setPlaced(history.current.pop()??placed);soundEngine.playGameFlip(soundEnabled)}
            }}><Undo2/></button>}
            <DoneButton ref={doneRef} show={canServe} onClick={finish} />
          </div>
        </div>
      )}

      {step === 'serve' && (
        <FeedServe character={character} reaction={reaction} runKey={servedKey} soundEnabled={soundEnabled} onRestart={restart}
          dish={<FruitPlate size="min(34vmin, 260px)" placed={placed} />} />
      )}

      <GestureHint show={showGesture&&(!brush||!placed.length)} kind={hintKind} target={hintTarget} from={hintKind === 'drag' ? fromRef : undefined} itemSrc={hintKind === 'drag' ? hintItem : undefined} />
    </CookScreen>
  );
};
