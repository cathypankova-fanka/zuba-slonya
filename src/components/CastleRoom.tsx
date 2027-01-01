import { Dress, PrincessDoll, readOutfits } from './PrincessDoll';
import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../utils/soundEngine';
import type { AllGameMode } from '../data/kitchenData';
import { MAP_MARKERS } from '../data/mapLayout';
import { partyCake } from '../utils/partyCake';
import './CastleRoom.css';
import { PalaceWing, RoomTabs } from './PalaceWing';

const favorites = ['fir', 'wardrobe', 'lift', 'pizza', 'fruitart', 'coloring', 'tshirt', 'face'].map(mode =>
  MAP_MARKERS.find(m => m.mode === mode)!);
const guests = [
  { id: 'hihi', name: 'Хи-Хи', magic: 'heart_sticker' },
  { id: 'vau', name: 'Вау', magic: 'butterfly_blue' },
  { id: 'piu', name: 'Пиу', magic: 'star_sticker' },
  { id: 'oi', name: 'Ой', magic: 'flower_sticker' },
];
const spots = ['cake', 'slonya', 'zuba', 'guest'] as const;
type Spot = typeof spots[number];
type Toy = Spot | 'crown';
type Point = { x: number; y: number };
const initial = { guest: 0, owner: 'cake' as Spot, zuba: { x: 21, y: 80 }, slonya: { x: 78, y: 79 } };
const key = 'anna.castle.v1';
const clip = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
function restore(): typeof initial {
  try {
    const s = JSON.parse(localStorage.getItem(key) || 'null');
    if (s && Number.isInteger(s.guest) && guests[s.guest] && spots.includes(s.owner) &&
      [s.slonya, s.zuba].every(p => p && p.x >= 12 && p.x <= 88 && p.y >= 57 && p.y <= 95)) return s;
  } catch { /* Storage is optional. */ }
  return initial;
}
const item = (name: string) => `/assets/items/accessories/${name}.webp`;
const hero = (name: string) => `/assets/princess/helpers/${name}.webp`;
type Drag = { toy: Toy; id: number; start: Point; dx: number; dy: number; moved: boolean };
type Props = { page:number; go:(n:number)=>void; soundEnabled: boolean; onExit: () => void; onPlay: (mode: AllGameMode) => void };

export function CastleRoom({ soundEnabled, onExit, onPlay, page, go }: Props) {
  const [open, setOpen] = useState(false);
  const [outfits] = useState(readOutfits);
  const [room, setRoom] = useState(restore);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [event, setEvent] = useState<{ spot: Spot; kind: 'eat' | 'magic' | 'play' | 'royal'; id: number } | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const actors = useRef<Partial<Record<Spot, HTMLButtonElement | null>>>({});
  const guest = guests[room.guest];
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(room)); } catch { /* In-memory play still works. */ }
  }, [room]);
  useEffect(() => {
    if (!event) return;
    const t = window.setTimeout(() => setEvent(null), event.kind === 'magic' ? 2700 : 1850);
    return () => clearTimeout(t);
  }, [event]);

  function react(spot: Spot, kind: NonNullable<typeof event>['kind']) {
    setEvent({ spot, kind, id: performance.now() });
    if (kind === 'eat') soundEngine.playGameChomp(soundEnabled);
    else if (kind === 'magic') soundEngine.playStickerChime(soundEnabled);
    else if (kind === 'royal') soundEngine.playGameReward(soundEnabled);
    else soundEngine.playGamePop(soundEnabled, 3 + spots.indexOf(spot));
  }

  function begin(e: React.PointerEvent, toy: Toy) {
    if (drag || !e.isPrimary || e.button !== 0) return;
    stage.current!.setPointerCapture(e.pointerId);
    setDrag({ toy, id: e.pointerId, start: { x: e.clientX, y: e.clientY }, dx: 0, dy: 0, moved: false });
    soundEngine.playTapPop(soundEnabled, 2);
  }

  function move(e: React.PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.start.x, dy = e.clientY - drag.start.y;
    if (drag.moved || Math.hypot(dx, dy) > 7) setDrag({ ...drag, dx, dy, moved: true });
  }

  function target(x: number, y: number, exclude?: Spot) {
    let best: Spot | undefined, distance = Infinity;
    for (const id of spots) {
      if (id === exclude) continue;
      const r = actors.current[id]?.getBoundingClientRect();
      if (!r || x < r.left - 20 || x > r.right + 20 || y < r.top - 36 || y > r.bottom + 16) continue;
      const d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2);
      if (d < distance) { best = id; distance = d; }
    }
    return best;
  }

  function finish(e: React.PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return;
    setDrag(null);
    const { toy, moved } = drag;
    const hit = target(e.clientX, e.clientY, toy === 'cake' ? 'cake' : undefined);
    if (toy === 'crown') {
      const owner = moved ? hit : spots[(spots.indexOf(room.owner) + 1) % spots.length];
      if (!owner) return;
      setRoom({ ...room, owner });
      react(owner, 'royal');
    } else if (toy === 'cake') {
      if (moved && !hit) return;
      react(hit ?? (room.owner === 'cake' ? 'zuba' : room.owner), 'eat');
    } else if (toy === 'guest') {
      react('guest', 'magic');
    } else if (moved) {
      const r = stage.current!.getBoundingClientRect();
      const p = room[toy];
      const margin = toy === 'zuba' ? 14 : 19;
      const x = clip(p.x + drag.dx * 100 / r.width, margin, 100 - margin);
      const y = clip(p.y + drag.dy * 100 / r.height, toy === 'zuba' ? 57 : 64, 94);
      const other = toy === 'zuba' ? room.slonya : room.zuba;
      if (Math.abs(other.x - x) < 23 && Math.abs(other.y - y) < 25) {
        react(toy, 'play');
        return;
      }
      setRoom({ ...room, [toy]: { x, y } });
      react(toy, 'play');
    } else react(toy, 'play');
  }

  const magic = event?.kind === 'magic';
  const flying = (toy: Toy) => drag?.toy === toy && drag.moved;
  const offset = (toy: Toy) => flying(toy) ? `translate(${drag!.dx}px,${drag!.dy}px)` : undefined;
  const labels = { cake: 'Торт', guest: guest.name, slonya: 'Слоня', zuba: 'Зуба' };
  const sprites = { cake: partyCake(), guest: hero(guest.id), slonya: hero('slonya'), zuba: hero('zuba') };

  const tabs=<RoomTabs page={page} change={n=>{setDrag(null);setEvent(null);setOpen(false);go(n);soundEngine.playGameFlip(soundEnabled)}}/>;
  if(page) return <main className="royal-room" aria-label="Замок принцесс">
    <PalaceWing key={page} page={page} sound={soundEnabled} guest={room.guest}
      change={guest=>setRoom({...room,guest})} build={()=>onPlay('assembly')}/>
    {tabs}
    <button className="royal-home" aria-label="В дом" onClick={onExit}><img src="/assets/design/ui/btn_home.webp" alt=""/></button>
  </main>;
  return <main className="royal-room" aria-label="Замок принцесс">
    {tabs}
    <div ref={stage} className="royal-stage" onPointerMove={move} onPointerUp={finish}
      onPointerCancel={() => setDrag(null)} onLostPointerCapture={() => setDrag(null)}>
      {spots.map(id => {
        const animal = id === 'slonya' || id === 'zuba';
        const active = event?.spot === id;
        const crowned = room.owner === id;
        const playing = animal && active && event.kind === 'play' && !crowned;
        const src = playing ? `/assets/helper_anim/${id}/${id === 'slonya' ? 'wave' : 'dance'}.webp` : sprites[id];
        const effect = magic ? guest.id : active ? event.kind : '';
        return <div key={id} className={`royal-actor royal-${id}`}
          style={{ ...(animal ? { left: room[id].x + '%', bottom: (100 - room[id].y) + '%' } : {}),
            zIndex: flying(id) || (crowned && flying('crown')) ? 12 : crowned ? 6 : id === 'cake' ? 5 : 2 }}>
          <div className="royal-body" style={{ transform: offset(id) }}>
            <div className={`royal-motion fx-${effect}`} key={effect ? event?.id : 'idle'}>
              <button type="button" ref={el => { actors.current[id] = el; }} aria-label={labels[id]}
                onPointerDown={e => begin(e, id)} className="royal-toy">
                {id === 'guest' ? <PrincessDoll id={room.guest} outfit={outfits[room.guest]} hideJewel={crowned} />
                  : <img src={src} draggable={false} alt="" className="royal-sprite" />}
              </button>
              {crowned && <button type="button" aria-label="Корона" className="royal-crown"
                style={{ transform: offset('crown') }} onPointerDown={e => begin(e, 'crown')}>
                <img src={item('crown')} draggable={false} alt="" />
              </button>}
              {active && event.kind === 'eat' && <img className="royal-bite" src={item('cake_slice')} alt="" />}
              {active && event.kind === 'royal' && <div className="royal-sparks">
                {[0,1,2,3,4,5].map(i => <img key={i} style={{ rotate: i * 60 + 'deg' }} src={item('star_sticker')} alt="" />)}
              </div>}
            </div>
          </div>
        </div>;
      })}
      <button type="button" className="royal-next" aria-label="Позвать другую принцессу"
        onClick={() => { setRoom({ ...room, guest: (room.guest + 1) % guests.length }); react('guest','play'); }}>
        <img src={hero(guests[(room.guest + 1) % guests.length].id)} alt="" />
        <svg viewBox="0 0 32 32"><path d="M7 16h17m-7-8 8 8-8 8" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none"/></svg>
      </button>
      {magic && <div key={event.id} className="royal-rain">
        {Array.from({ length: 16 }, (_, i) => <img key={i} src={item(guest.magic)} alt=""
          style={{ left: (i * 37 % 96) + '%', animationDelay: (i % 5) * .14 + 's' }} />)}
      </div>}
    </div>
    <button className="royal-home" aria-label="В дом" onClick={onExit}>
      <img src="/assets/design/ui/btn_home.webp" alt="" />
    </button>
    {open && <div className="royal-choices" onClick={() => setOpen(false)}>
      <div className="grid grid-cols-4 portrait:grid-cols-3 gap-[2vmin] animate-pop-in">
        {favorites.map(m => <button key={m.mode} type="button" aria-label={m.aria}
          className="rounded-full border-[.75vmin] border-white shadow-xl active:scale-90 overflow-hidden"
          onClick={() => onPlay(m.mode)}>
          {m.mode === 'wardrobe' ? <span className="block w-full h-full bg-rose-100 p-[10%]"><Dress id={0}/></span>
            : <img src={m.mode==='fir'?'/assets/fir/fir.webp':`/assets/princess/markers/${m.img}.webp`} alt="" />}
        </button>)}
      </div>
    </div>}
    <button className="royal-chest" aria-label="Любимые игры" aria-expanded={open}
      onClick={() => { setOpen(!open); soundEngine.playGameFlip(soundEnabled); }}>
      <img src="/assets/items/house/toychest.webp" alt="" />
    </button>
    <button className="royal-bake" aria-label="Испечь торт" onClick={() => onPlay('cake')}>
      <img src={item('chef_hat')} alt="" />
    </button>
  </main>;
}
