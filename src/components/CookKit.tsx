import kitchenPreview from '../pizzaPreview/kitchen.webp?inline';
import './HomeScenes.css';
import { cycleGuest } from './Cafe';
import { passengerContext } from './PrincessDoll';
const kitchens = {
  picnic:'/assets/town/park.webp',
  beach:'/assets/cook/beach.webp',italy:'/assets/cook/italy.webp',bakery:'/assets/cook/bakery.webp'
};
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { soundEngine } from '../utils/soundEngine';

/**
 * Общий каркас кулинарных миссий в стиле «крупный план на весь экран»:
 * - каждый шаг занимает весь экран (столешница + крупный объект по центру);
 * - ингредиенты лежат на больших тарелках внизу (нажать или перетащить);
 * - анимированная рука показывает жест (нажать / перетащить / покрутить / разрезать / намазать),
 *   цель подсвечивается — визуальная подсказка наравне со звуковой.
 */

// ---------------------------------------------------------------- экран шага

export const CookScreen: React.FC<{
  stepKey: string;
  stepIdx: number;
  total: number;
  recipe?: React.ReactNode;
  tray?: React.ReactNode;
  done?: boolean;
  /** лента-карусель на всю ширину (без боковых отступов) */
  trayLoop?: boolean;
  /** свой фон вместо кухонной столешницы (CSS background) */
  bg?: string;
  homeScene?: boolean;
  bakery?: boolean;
  kitchen?: keyof typeof kitchens;
  children: React.ReactNode;
}> = ({ stepKey, stepIdx, total, recipe, tray, done, trayLoop, bg, bakery, kitchen, homeScene, children }) => {
  const passenger = React.useContext(passengerContext);
  const [guest,setGuest] = useState(passenger);
  const hall = kitchen && (stepKey==='pick'||stepKey==='serve');
  useEffect(() => {
    document.body.dataset.cook = '1';
    return () => { delete document.body.dataset.cook; };
  }, []);
  return (
  <passengerContext.Provider value={guest}>
  <cycleGuest.Provider value={()=>setGuest(g=>g===null?0:g===3?null:g+1)}>
  <div data-kitchen={kitchen} data-step={stepKey} data-home={homeScene||undefined} className={`fixed inset-0 z-[25] overflow-hidden select-none bg-[#F6D9B8] ${kitchen?'cafe-kitchen':''}`} style={bg ? { background: bg } : undefined}>
    {/* столешница */}
    {kitchen && <img className={'cafe-scene '+(hall?'cafe-hall':'')} alt="" draggable={false}
      src={hall?'/assets/cook/cafe.webp':kitchens[kitchen]}/>}
    {bakery && <img src="/assets/cook/bakery.webp" onError={e => {
        if (e.currentTarget.src !== kitchenPreview) e.currentTarget.src = kitchenPreview;
      }} alt="" draggable={false}
      className="absolute left-0 w-full object-cover object-center pointer-events-none" style={{top: '-13%', height: '113%'}} />}
    {!bg && !bakery && !kitchen && <img src="/assets/cook/counter_land.webp" alt="" draggable={false}
      className="absolute inset-0 w-full h-full object-cover pointer-events-none portrait:hidden" />}
    {!bg && !bakery && !kitchen && <img src="/assets/cook/counter_port.webp" alt="" draggable={false}
      className="absolute inset-0 w-full h-full object-cover pointer-events-none landscape:hidden" />}

    <div className="relative z-10 w-full h-full flex flex-col items-center">
      {/* прогресс: крупные кружки-шаги без текста */}
      <div className="cook-progress pt-[max(10px,env(safe-area-inset-top))] flex items-center gap-2 shrink-0">
        {Array.from({ length: total }).map((_, i) => (
          <span key={i} data-state={i<stepIdx?'ready':i===stepIdx?'current':undefined}
            className={`rounded-full border-[3px] border-white shadow transition-all duration-300 ${
              i < stepIdx ? 'w-4 h-4 sm:w-5 sm:h-5 bg-[#10C97A]' : i === stepIdx ? 'w-6 h-6 sm:w-7 sm:h-7 bg-[#FFB800] animate-pulse' : 'w-4 h-4 sm:w-5 sm:h-5 bg-white/70'}`} />
        ))}
      </div>

      {/* рецепт-образец в углу */}
      {recipe && (
        <div className="cook-recipe absolute right-3 top-3 sm:right-5 sm:top-5 rounded-full bg-white/95 shadow-xl border-4 border-white flex items-center justify-center overflow-hidden"
          style={{ width: 'min(18vmin, 132px)', height: 'min(18vmin, 132px)' }}>
          {recipe}
        </div>
      )}

      {/* крупный объект шага */}
      <div key={stepKey} className="flex-1 min-h-0 w-full flex items-center justify-center animate-step-in">
        {children}
      </div>

      {/* тарелки с ингредиентами */}
      {tray && (
        <div key={`tray-${stepKey}`} className={`cook-tray shrink-0 w-full pb-[max(12px,env(safe-area-inset-bottom))] animate-tray-in ${trayLoop ? '' : 'flex flex-wrap items-end justify-center gap-[1.8vmin] px-[clamp(96px,15vw,160px)]'}`}>
          {tray}
        </div>
      )}
    </div>

    {done && (
      <div className="absolute inset-0 z-20 pointer-events-none flex items-center justify-center">
        {kitchen?<img src="/assets/items/accessories/star_sticker.webp" className="w-[22vmin] animate-done-pop drop-shadow-xl" alt=""/>:<div className="text-[22vmin] animate-done-pop drop-shadow-xl">⭐</div>}
      </div>
    )}
  </div>
  </cycleGuest.Provider>
  </passengerContext.Provider>
  );
};

// ---------------------------------------------------------------- бесконечная лента

const LoopCtx = React.createContext<{ scrollBy: (dx: number) => void; fling: (v: number) => void; copy: number } | null>(null);

/**
 * Непрерывная зацикленная лента тарелок: листается пальцем вбок (и по тарелкам тоже), по кругу без конца.
 * Тарелку можно вытянуть вверх — это перетаскивание ингредиента.
 */
export const LoopScroller: React.FC<{ children: React.ReactNode[] }> = ({ children }) => {
  const ref = useRef<HTMLDivElement>(null);
  const copyW = useRef(0);
  const inertia = useRef(0);
  const wrap = () => {
    const el = ref.current;
    if (!el || !copyW.current) return;
    if (el.scrollLeft < copyW.current * 0.5) el.scrollLeft += copyW.current;
    else if (el.scrollLeft > copyW.current * 1.5) el.scrollLeft -= copyW.current;
  };
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const first = el.querySelector<HTMLElement>('[data-copy="0"]');
      copyW.current = first ? first.offsetWidth : el.scrollWidth / 3;
      el.scrollLeft = copyW.current;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [children.length]);
  const api = React.useMemo(() => ({
    scrollBy: (dx: number) => { const el = ref.current; if (el) { el.scrollLeft += dx; wrap(); } },
    fling: (v: number) => {
      cancelAnimationFrame(inertia.current);
      let vel = v;
      const step = () => {
        const el = ref.current;
        if (!el || Math.abs(vel) < 0.4) return;
        el.scrollLeft += vel; wrap(); vel *= 0.94;
        inertia.current = requestAnimationFrame(step);
      };
      inertia.current = requestAnimationFrame(step);
    },
  }), []);
  return (
    <div ref={ref} onScroll={wrap} className="w-full overflow-x-auto no-scrollbar" style={{ scrollbarWidth: 'none' }}>
      <div className="flex w-max items-end">
        {[0, 1, 2].map((c) => (
          <LoopCtx.Provider key={c} value={{ ...api, copy: c }}>
            <div data-copy={c} className="flex items-end gap-[2.2vmin] pr-[2.2vmin] py-3">{children}</div>
          </LoopCtx.Provider>
        ))}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- тарелка

/** Эффект «положили»: картинка летит дугой с тарелки на место, а там — брызги звёздочек. Без React-состояния. */
const BURST_COLORS = ['#FFD54A', '#FF8FB1', '#7FDBFF', '#9BE15D', '#FFFFFF', '#FFB347'];
export function sparkleBurst(x: number, y: number, n = 12, kitchen?:string): void {
  if (typeof document === 'undefined'||window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('span');
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4, d = 40 + Math.random() * 50, sz = 7 + Math.random() * 9;
    el.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${sz}px;height:${sz}px;z-index:70;pointer-events:none;border-radius:${i % 3 ? '50%' : '2px'};background:${BURST_COLORS[i % BURST_COLORS.length]};box-shadow:0 0 6px rgba(255,255,255,.9)`;
    if (kitchen) el.className='cafe-spark cafe-spark-'+kitchen;
    document.body.appendChild(el);
    el.animate([
      { transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(1) rotate(${Math.random() * 180}deg)`, opacity: 0 },
    ], { duration: 550 + Math.random() * 200, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => el.remove();
  }
}
function flyTo(src: string, from: DOMRect, to: { x: number; y: number }, w: number, onLand: () => void): void {
  const el = document.createElement('img');
  el.src = src;
  el.style.cssText = `position:fixed;left:0;top:0;width:${w}px;z-index:70;pointer-events:none;filter:drop-shadow(0 8px 8px rgba(0,0,0,.3))`;
  document.body.appendChild(el);
  const fx = from.left + from.width / 2, fy = from.top + from.height / 2;
  const mx = (fx + to.x) / 2, my = Math.min(fy, to.y) - 90;
  el.animate([
    { transform: `translate(${fx}px, ${fy}px) translate(-50%,-50%) scale(1)` },
    { transform: `translate(${mx}px, ${my}px) translate(-50%,-50%) scale(1.25) rotate(-12deg)`, offset: 0.5 },
    { transform: `translate(${to.x}px, ${to.y}px) translate(-50%,-50%) scale(.8) rotate(8deg)`, opacity: 0.2 },
  ], { duration: 480, easing: 'ease-in-out' }).onfinish = () => { el.remove(); onLand(); };
}

/**
 * Большая тарелка с ингредиентом внизу экрана. Нажатие → onPick, перетаскивание на target → onDrop(точка).
 */
export const Plate: React.FC<{
  src: string;
  label: string;
  onPick?: () => void;
  brush?: (distance:number, point:{x:number;y:number})=>void;
  onCarry?: (x: number, y: number) => void;
  target?: React.RefObject<HTMLElement | null>;
  onDrop?: (x: number, y: number) => void;
  selected?: boolean;
  dim?: boolean;
  wrong?: boolean;
  badge?: number;
  size?: string;
  plateRef?: React.Ref<HTMLButtonElement>;
}> = ({ src, label, onPick, onCarry, brush, target, onDrop, selected, dim, wrong, badge, size = 'clamp(62px, 13.5vmin, 120px)', plateRef }) => {
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ x: number; y: number; moved: boolean; mode?: 'drag' | 'scroll'; lx: number; v: number } | null>(null);
  const loop = React.useContext(LoopCtx);
  const previous = useRef<{x:number;y:number}|null>(null);
  const paint = (r:DOMRect,cx:number,cy:number,drop=false)=>{
    if(!brush) return;
    const x=(cx-r.left)/r.width,y=(cy-r.top)/r.height;
    if(!drop && (x<0||x>1||y<0||y>1)) {previous.current=null;return}
    const point={x:Math.min(1,Math.max(0,x)),y:Math.min(1,Math.max(0,y))};
    const last=previous.current;
    const distance=last?Math.hypot(point.x-last.x,point.y-last.y):.12;
    if(distance<.012) return;
    previous.current=point;
    brush(Math.min(.35,distance),point);
  };
  const aim = useRef<HTMLElement|null>(null);
  const clearAim = () => {
    aim.current?.classList.remove('cook-aim','cook-ready');
    aim.current=null;
  };
  useEffect(()=>clearAim,[]);
  const wrongRef = useRef(wrong);
  wrongRef.current = wrong;
  const btnEl = useRef<HTMLButtonElement | null>(null);
  /** после выбора: если ингредиент подошёл (игра не пометила «не то») — полёт к цели и звёздочки */
  const celebrate = (at?: { x: number; y: number }) => {
    const r = target?.current?.getBoundingClientRect();
    if (!r) return;
    const kitchen = btnEl.current?.closest<HTMLElement>('[data-kitchen]')?.dataset.kitchen;
    window.setTimeout(() => {
      if (wrongRef.current) return;
      const to = at ?? { x: r.left + r.width / 2, y: r.top + r.height * 0.45 };
      const landing = () => sparkleBurst(to.x, to.y, 12, kitchen);
      const b = btnEl.current?.getBoundingClientRect();
      if (at || !b || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { landing(); return; }
      flyTo(src, b, to, b.width * 0.7, landing);
    }, 40);
  };

  const down = (e: React.PointerEvent) => {
    if (dim || start.current || !e.isPrimary) return;
    previous.current=null;
    loop?.fling(0);
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
    start.current = { x: e.clientX, y: e.clientY, moved: false, lx: e.clientX, v: 0 };
  };
  const move = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s) return;
    if (!s.moved && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 12) {
      s.moved = true;
      // в ленте: вбок — листаем, вверх — тянем ингредиент
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      s.mode = loop && Math.abs(dx) > Math.abs(dy) * 1.8 ? 'scroll' : 'drag';
    }
    if (!s.moved) return;
    if (s.mode === 'scroll' && e.clientY < s.y-36) s.mode='drag';
    if (s.mode === 'scroll' && loop) {
      const d = e.clientX - s.lx;
      loop.scrollBy(-d);
      s.v = -d;
      s.lx = e.clientX;
      return;
    }
    const zone = target?.current;
    if (zone) {
      if(aim.current!==zone){clearAim();aim.current=zone;zone.classList.add('cook-aim')}
      const r=zone.getBoundingClientRect();
      zone.classList.toggle('cook-ready',withinDrop(r,e.clientX,e.clientY));
      paint(r,e.clientX,e.clientY);
    }
    onCarry?.(e.clientX, e.clientY);
    if (target || onDrop) setDrag({ x: e.clientX, y: e.clientY });
  };
  const withinDrop = (r:DOMRect,x:number,y:number) => {
    const pad=Math.min(46,Math.max(24,r.width*.11));
    return x>=r.left-pad && x<=r.right+pad && y>=r.top-pad && y<=r.bottom+pad;
  };
  const up = (e: React.PointerEvent) => {
    if(!e.isPrimary) return;
    clearAim();
    const s = start.current;
    start.current = null;
    setDrag(null);
    if (!s) return;
    if (!s.moved) { onPick?.(); if (onPick) celebrate(); return; }
    if (s.mode === 'scroll') { loop?.fling(s.v); return; }
    const r = target?.current?.getBoundingClientRect();
    if (r && withinDrop(r,e.clientX,e.clientY)) {
      paint(r,e.clientX,e.clientY,true);
      onDrop?.(e.clientX, e.clientY);
      if (onDrop || brush) celebrate({ x: e.clientX, y: e.clientY });
    }
  };

  return (
    <>
      <button ref={(el) => {
          btnEl.current = el;
          if (loop && loop.copy !== 1) return;
          if (typeof plateRef === 'function') plateRef(el); else if (plateRef) (plateRef as React.MutableRefObject<HTMLButtonElement | null>).current = el;
        }} type="button" aria-label={label}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { clearAim(); start.current = null; setDrag(null); }} onLostPointerCapture={()=>{clearAim();start.current=null;setDrag(null)}}
        data-copy-btn={loop?.copy ?? 1} data-selected={selected||undefined}
        className={`relative shrink-0 rounded-full flex items-center justify-center transition-all duration-200 ${
          dim ? 'opacity-35 scale-90' : selected ? 'scale-110 -translate-y-2' : 'active:scale-95'} ${wrong ? 'animate-[wiggle_0.4s]' : ''}`}
        style={{
          width: size, height: size, touchAction: 'none',
          background: 'radial-gradient(circle at 50% 45%, #ffffff 0 55%, #F1ECE4 56% 62%, #ffffff 63% 70%, #E7DFD3 71% 100%)',
          boxShadow: selected ? '0 0 0 5px #FFB800, 0 10px 18px rgba(0,0,0,0.25)' : '0 8px 16px rgba(0,0,0,0.22)',
        }}>
        <img src={src} alt="" draggable={false} className="w-[68%] h-[68%] object-contain pointer-events-none drop-shadow"
          style={{ opacity: drag ? 0.35 : 1 }} />
        {badge !== undefined && badge > 0 && (
          <span className="absolute -top-1 -right-1 min-w-7 h-7 px-1 rounded-full bg-[#FF3B5C] text-white text-base font-bold flex items-center justify-center border-2 border-white">{badge}</span>
        )}
      </button>
      {drag && createPortal(
        <img src={src} alt="" draggable={false} className="fixed z-[60] pointer-events-none drop-shadow-2xl"
          style={{ left: drag.x, top: drag.y, width: `calc(${size} * 0.8)`, transform: brush?'translate(-50%,-100%) rotate(-22deg)':'translate(-50%,-78%) scale(1.24)' }} />,
        document.body,
      )}
    </>
  );
};

// ---------------------------------------------------------------- подсказка-жест

export type HintKind = 'tap' | 'drag' | 'circle' | 'swipe' | 'rub' | 'hold' | 'stroke' | 'scan';

/**
 * Показывает, через сколько после начала шага (и после бездействия) включать подсказку.
 * Любое касание экрана прячет её и перезапускает таймер.
 */
export function useStepHint(stepKey: string, firstDelay = 2200, idleDelay = 7000, enabled = true): boolean {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!enabled) { setShow(false); return; }
    let t = window.setTimeout(() => setShow(true), firstDelay);
    const onDown = () => {
      setShow(false);
      window.clearTimeout(t);
      t = window.setTimeout(() => setShow(true), idleDelay);
    };
    document.addEventListener('pointerdown', onDown, true);
    setShow(false);
    return () => { window.clearTimeout(t); document.removeEventListener('pointerdown', onDown, true); };
  }, [stepKey, firstDelay, idleDelay, enabled]);
  return show;
}

const HAND = (
  <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-[0_6px_6px_rgba(0,0,0,0.35)]">
    <path d="M27 6c3 0 5 2 5 5v18l4-2c3-1 6 1 6 4l1-1c3-1 6 1 6 4l1-1c3-1 6 1 6 5v12c0 8-6 14-14 14H33c-6 0-10-3-13-8L8 37c-2-3 0-6 3-6 2 0 4 1 5 3l6 8V11c0-3 2-5 5-5z" fill="#FFE0BD" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
    <path d="M27 6c3 0 5 2 5 5v18" fill="none" stroke="#E8A66B" strokeWidth="1.5" />
  </svg>
);

/**
 * Анимированная рука: двигается по траектории жеста над целью (и от тарелки к цели для drag).
 * Цель обводится пульсирующим кольцом.
 */
export const GestureHint: React.FC<{
  show: boolean;
  kind: HintKind;
  target: React.RefObject<Element | null>;
  from?: React.RefObject<Element | null>;
  itemSrc?: string;
  /** не обводить цель кольцом (например, когда цель — ряд вариантов и кольцо «подсказало» бы один из них) */
  noRing?: boolean;
}> = ({ show, kind, target, from, itemSrc, noRing }) => {
  const handRef = useRef<HTMLDivElement>(null);
  const itemRef = useRef<HTMLImageElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!show) return;
    let raf = 0;
    const t0 = performance.now();
    const period = kind === 'tap' ? 1200 : kind === 'hold' ? 2000 : 2200;
    const tick = (now: number) => {
      const tr = target.current?.getBoundingClientRect();
      const hand = handRef.current;
      if (!tr || !hand) { raf = requestAnimationFrame(tick); return; }
      const cx = tr.left + tr.width / 2, cy = tr.top + tr.height / 2;
      const R = Math.min(tr.width, tr.height) / 2;
      const t = ((now - t0) % period) / period;
      let x = cx, y = cy, scale = 1, opacity = 1, showItem = false;
      if (kind === 'tap' || kind === 'hold') {
        const press = kind === 'tap' ? Math.sin(t * Math.PI * 2) : t < 0.2 ? t / 0.2 : t > 0.85 ? (1 - t) / 0.15 : 1;
        scale = kind === 'tap' ? 1 - Math.max(0, press) * 0.18 : 1 - press * 0.15;
        y = cy + 6 - (kind === 'tap' ? Math.max(0, press) * 10 : 0);
      } else if (kind === 'drag' && from?.current) {
        const fr = from.current.getBoundingClientRect();
        const fx = fr.left + fr.width / 2, fy = fr.top + fr.height / 2;
        const k = t < 0.15 ? 0 : t > 0.8 ? 1 : (t - 0.15) / 0.65;
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        x = fx + (cx - fx) * e; y = fy + (cy - fy) * e - Math.sin(e * Math.PI) * 60;
        opacity = t > 0.9 ? (1 - t) / 0.1 : 1;
        showItem = t > 0.12 && t < 0.86;
      } else if (kind === 'circle') {
        const a = t * Math.PI * 2;
        x = cx + Math.cos(a) * R * 0.5; y = cy + Math.sin(a) * R * 0.5;
      } else if (kind === 'swipe') {
        const k = t < 0.7 ? t / 0.7 : 1;
        x = cx - R * 0.8 + k * R * 1.6; y = cy - R * 0.5 + k * R;
        opacity = t > 0.8 ? (1 - t) / 0.2 : 1;
      } else if (kind === 'stroke') {
        // провести пальцем вдоль цели: сверху вниз (вертикальная) или слева направо (горизонтальная)
        const k = t < 0.75 ? t / 0.75 : 1;
        if (tr.height > tr.width) { x = cx; y = tr.top + k * tr.height; } else { x = tr.left + k * tr.width; y = cy; }
        opacity = t > 0.85 ? (1 - t) / 0.15 : 1;
      } else if (kind === 'scan') {
        // рука плавно водит над рядом вариантов: «выбери одного»
        x = cx + Math.sin(t * Math.PI * 2) * tr.width * 0.38; y = cy - tr.height * 0.15;
      } else if (kind === 'rub') {
        x = cx + Math.sin(t * Math.PI * 6) * R * 0.45; y = cy - R * 0.35 + t * R * 0.7;
      }
      hand.style.transform = `translate(${x - 14}px, ${y - 6}px) scale(${scale})`;
      hand.style.opacity = String(opacity);
      const item = itemRef.current;
      if (item) {
        item.style.opacity = showItem ? '0.95' : '0';
        item.style.transform = `translate(${x - 34}px, ${y - 60}px)`;
      }
      const ring = ringRef.current;
      if (ring) {
        const pad = 10;
        ring.style.left = `${tr.left - pad}px`; ring.style.top = `${tr.top - pad}px`;
        ring.style.width = `${tr.width + pad * 2}px`; ring.style.height = `${tr.height + pad * 2}px`;
      }
      const trail = trailRef.current;
      if (trail) {
        if (kind === 'circle') {
          const r = R * 0.5;
          Object.assign(trail.style, { display: 'block', left: `${cx - r}px`, top: `${cy - r}px`, width: `${2 * r}px`, height: `${2 * r}px`, borderRadius: '50%', transform: 'none', borderWidth: '6px' });
        } else if (kind === 'swipe') {
          const len = Math.hypot(R * 1.6, R);
          const ang = Math.atan2(R, R * 1.6);
          Object.assign(trail.style, { display: 'block', left: `${cx - len / 2}px`, top: `${cy}px`, width: `${len}px`, height: '0px', borderRadius: '0', transform: `rotate(${ang}rad)`, borderWidth: '4px' });
        } else trail.style.display = 'none';
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [show, kind, target, from]);

  if (!show) return null;
  return createPortal(
    <div className="fixed inset-0 z-[55] pointer-events-none">
      {!noRing && <div ref={ringRef} className="absolute rounded-full border-[5px] border-[#FFB800] animate-ping-soft" />}
      <div ref={trailRef} className="absolute border-dashed border-white/90" style={{ display: 'none' }} />
      {itemSrc && <img ref={itemRef} src={itemSrc} alt="" className="absolute left-0 top-0 w-[68px] h-[68px] object-contain opacity-0 drop-shadow-xl" />}
      <div ref={handRef} className="absolute left-0 top-0 w-20 h-20 sm:w-24 sm:h-24" style={{ opacity: 0 }}>{HAND}</div>
    </div>,
    document.body,
  );
};

// ---------------------------------------------------------------- бутылочка

/** Бутылочка сиропа нужного цвета (рисуем сами — цвет точно как у сиропа). */
const bottleCache: Record<string, string> = {};
export const bottleSrc = (c: string) => (bottleCache[c] ??= 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 160'><path d='M45 3h10l5 23H40z' fill='#fff' stroke='#cfcfcf' stroke-width='2'/>` +
  `<rect x='30' y='24' width='40' height='18' rx='6' fill='#fff' stroke='#cfcfcf' stroke-width='2'/>` +
  `<path d='M20 48q0-8 8-8h44q8 0 8 8v96q0 13-13 13H33q-13 0-13-13z' fill='${c}' stroke='rgba(0,0,0,.18)' stroke-width='2'/>` +
  `<rect x='28' y='54' width='9' height='84' rx='4.5' fill='#fff' opacity='.4'/>` +
  `<circle cx='57' cy='100' r='17' fill='#fff' opacity='.92'/><path d='M57 88c6 8 9 12 9 16a9 9 0 0 1-18 0c0-4 3-8 9-16z' fill='${c}'/></svg>`));

// ---------------------------------------------------------------- «что нужно»

export interface NeedItem { key: string; src: string; done: boolean; now?: boolean }

/**
 * Ряд «что нужно» над сценой: кружочки с картинками; нужное сейчас мигает жёлтым, сделанное — с зелёной галочкой.
 * ordered — между кружочками стрелочки (класть по порядку). Сам ужимается, если кружочков много.
 */
export const NeedRow: React.FC<{ items: NeedItem[]; ordered?: boolean; lead?: string }> = ({ items, ordered, lead }) => {
  const many = items.length + (lead ? 1 : 0) > 4;
  const size = many ? 'min(11vmin, 72px)' : 'min(14vmin, 88px)';
  return (
    <div className={`flex items-center justify-center ${many ? 'gap-[0.8vmin]' : 'gap-[2vmin]'} px-2 shrink-0`} aria-hidden>
      {lead && (
        <>
          <span className="rounded-full bg-white/95 shadow-lg border-4 border-white flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
            <img src={lead} alt="" className="w-[84%] h-[84%] object-contain" />
          </span>
          <span className="text-white font-black drop-shadow text-[min(6vmin,34px)]">=</span>
        </>
      )}
      {items.map((it, i) => (
        <React.Fragment key={it.key}>
          {ordered && i > 0 && <span className="text-white/90 font-black text-[min(4vmin,24px)] drop-shadow">›</span>}
          <span className={`relative rounded-full bg-white/95 shadow-lg border-4 flex items-center justify-center shrink-0 transition-all ${it.done ? 'border-[#10C97A]' : it.now !== false ? 'border-[#FFB800] animate-pulse' : 'border-white opacity-70'}`}
            style={{ width: size, height: size }}>
            <img src={it.src} alt="" className="w-[76%] h-[76%] object-contain" />
            {it.done && <span className="absolute -right-1 -top-1 w-[42%] h-[42%] rounded-full bg-[#10C97A] text-white font-black flex items-center justify-center text-[min(4.5vmin,22px)]">✓</span>}
          </span>
        </React.Fragment>
      ))}
    </div>
  );
};

// ---------------------------------------------------------------- корзинка (вид сверху)

/** Плетёная корзинка, вид сверху: продукты лежат внутри (обрезаются краем), ручка — дугой поверх. */
export const TopBasket: React.FC<{ items: string[]; size: string; boxRef?: React.Ref<HTMLDivElement> }> = ({ items, size, boxRef }) => {
  // места внутри овала (доли), по кругу от центра
  const SLOTS = [[0.3, 0.26], [0.7, 0.26], [0.5, 0.74], [0.26, 0.7], [0.74, 0.7], [0.5, 0.22], [0.14, 0.48], [0.86, 0.48]];
  return (
    <div ref={boxRef} className="relative shrink-0" style={{ width: size, height: `calc(${size} * 0.78)` }}>
      {/* тень */}
      <div className="absolute left-[4%] right-[4%] top-[14%] bottom-[-4%] rounded-[50%] bg-black/25 blur-md" />
      {/* обод из прутьев */}
      <div className="absolute inset-[6%_2%_2%_2%] rounded-[50%]" style={{
        background: 'repeating-conic-gradient(from 0deg, #C98A4B 0deg 7deg, #A86A33 7deg 14deg)',
        boxShadow: 'inset 0 0 0 4px #8A5426, inset 0 -10px 18px rgba(0,0,0,.25)',
      }} />
      {/* дно корзинки с плетением */}
      <div className="absolute rounded-[50%] overflow-hidden" style={{
        left: '11%', right: '11%', top: '17%', bottom: '12%',
        background: 'repeating-linear-gradient(90deg, #B97A3E 0 9%, #9A5F2C 9% 11%), #B97A3E',
        boxShadow: 'inset 0 10px 22px rgba(0,0,0,.45)',
      }}>
        <div className="absolute inset-0" style={{ background: 'repeating-linear-gradient(0deg, transparent 0 12%, rgba(90,50,20,.45) 12% 14%)' }} />
        {/* клетчатая салфетка */}
        <div className="absolute inset-[8%] rounded-[50%] opacity-90" style={{ background: 'repeating-linear-gradient(0deg, rgba(239,68,68,.55) 0 10%, transparent 10% 20%), repeating-linear-gradient(90deg, rgba(239,68,68,.55) 0 10%, #FFF7ED 10% 20%)' }} />
        {items.map((src, i) => {
          const [x, y] = SLOTS[i % SLOTS.length];
          return (
            <img key={i} src={src} alt="" draggable={false} className="absolute pointer-events-none"
              style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: '34%', transform: `translate(-50%,-50%) rotate(${(i * 47) % 50 - 25}deg)`, filter: 'drop-shadow(0 4px 3px rgba(0,0,0,.35))', animation: 'drop-in .45s cubic-bezier(.3,1.4,.5,1) both' }} />
          );
        })}
      </div>
      {/* ручка дугой (вид сверху — полоска через корзинку) */}
      <div className="absolute pointer-events-none rounded-full" style={{
        left: '-2%', right: '-2%', top: '44%', height: '9%',
        background: 'repeating-linear-gradient(115deg, #C98A4B 0 8px, #9A5F2C 8px 12px)',
        boxShadow: '0 6px 8px rgba(0,0,0,.35), inset 0 2px 0 rgba(255,255,255,.3)', opacity: 0.92,
      }} />
    </div>
  );
};

// ---------------------------------------------------------------- духовка

/**
 * Духовка как в пицце: блюдо на подставке рядом — перетащить внутрь; держать кнопку 🔥 — печётся (жар, тэны, шкала);
 * звенит 🔔 — смахнуть дверцу вниз (или нажать) — блюдо выезжает с паром → onDone.
 * dish(baked) рисует блюдо (до/после выпекания); квадратное.
 */
export const BakeOven: React.FC<{ dish: (baked: boolean) => React.ReactNode; soundEnabled: boolean; onReady?: () => void; onDone: () => void; holdSecs?: number; tray?: string }> = ({ dish, soundEnabled, onReady, onDone, holdSecs = 3.6, tray = '#D6A56A' }) => {
  const [st, setSt] = useState<'idle' | 'in' | 'baking' | 'ready' | 'open' | 'out'>('idle');
  const [pct, setPct] = useState(0);
  const [heating, setHeating] = useState(false);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const ovenRef = useRef<HTMLDivElement>(null);
  const peelRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLButtonElement>(null);
  const doorRef = useRef<HTMLButtonElement>(null);
  const doorY = useRef<number | null>(null);
  const cb = useRef({ onReady, onDone }); cb.current = { onReady, onDone };

  useEffect(() => {
    if (!heating || (st !== 'in' && st !== 'baking')) return;
    if (st === 'in') setSt('baking');
    let raf = 0, last = performance.now(), tick = 0;
    const f = (now: number) => {
      const dt = (now - last) / 1000; last = now; tick += dt;
      if (tick > 0.35) { tick = 0; soundEngine.playGamePop(soundEnabled, 1); }
      setPct((p) => {
        const n = Math.min(1, p + dt / holdSecs);
        if (p < 1 && n >= 1) { setHeating(false); setSt('ready'); soundEngine.playGameReward(soundEnabled); cb.current.onReady?.(); }
        return n;
      });
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    const up = () => setHeating(false);
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, [heating, st, soundEnabled, holdSecs]);

  const open = () => {
    if (st !== 'ready') return;
    setSt('open'); soundEngine.playGameFlip(soundEnabled);
    window.setTimeout(() => { setSt('out'); soundEngine.playGameOk(soundEnabled); }, 900);
    window.setTimeout(() => cb.current.onDone(), 2000);
  };
  const up = (e: React.PointerEvent) => {
    if (!drag) return;
    setDrag(null);
    const r = ovenRef.current?.getBoundingClientRect();
    if (r && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) { setSt('in'); soundEngine.playGamePop(soundEnabled, 3); }
  };

  const portrait = typeof window !== 'undefined' && window.innerHeight > window.innerWidth * 1.2;
  const OV = portrait ? 'min(84vw, 44vh, 520px)' : 'min(58vmin, 520px)';
  const inside = st !== 'idle';
  const baked = st === 'ready' || st === 'open' || st === 'out';
  const glow = heating ? 1 : st === 'baking' ? 0.45 : st === 'ready' ? 0.6 : 0;
  const hint = useStepHint(`oven-${st}`, 2400, 7000, !heating && st !== 'open' && st !== 'out' && !drag);

  return (
    <div className={`flex ${portrait ? 'flex-col' : 'flex-row'} items-center gap-[4vmin]`}>
      <div ref={ovenRef} className="relative rounded-[2rem] shrink-0" style={{ width: OV, height: `calc(${OV} * 0.86)`, background: 'linear-gradient(#CBD5E1, #94A3B8)', boxShadow: '0 18px 30px rgba(0,0,0,.3), inset 0 4px 0 #F1F5F9' }}>
        <div className="absolute left-[5%] right-[5%] top-[4%] h-[16%] rounded-xl bg-[#334155] flex items-center justify-between px-[4%]">
          <div className="flex gap-1">{[0, 1, 2].map((k) => <span key={k} className="w-3 h-3 rounded-full" style={{ background: glow > 0 ? '#FB923C' : '#475569' }} />)}</div>
          <div className="h-[40%] w-[44%] rounded-full bg-[#1E293B] overflow-hidden"><div className="h-full rounded-full" style={{ width: `${pct * 100}%`, background: 'linear-gradient(90deg,#FDE047,#F97316,#DC2626)' }} /></div>
          <button ref={knobRef} type="button" aria-label="Огонь"
            onPointerDown={(e) => { e.preventDefault(); if (st === 'in' || st === 'baking') setHeating(true); }}
            className={`relative h-[86%] aspect-square rounded-full border-4 border-white flex items-center justify-center touch-none transition-transform ${heating ? 'scale-90 bg-[#F97316]' : 'bg-[#EF4444]'} ${(st === 'in' || st === 'baking') && !heating ? 'animate-pulse ring-4 ring-[#FDE047]' : ''}`}
            style={{ fontSize: `calc(${OV} * 0.07)` }}>🔥</button>
        </div>
        <div className="absolute left-[7%] right-[7%] top-[24%] bottom-[7%] rounded-[1.2rem] overflow-hidden flex items-center justify-center" style={{ background: '#1E1B1A', boxShadow: `inset 0 0 ${40 + glow * 80}px rgba(251,146,60,${0.25 + glow * 0.7})` }}>
          <div className="absolute left-[6%] right-[6%] top-[8%] h-[4%] rounded-full" style={{ background: glow > 0 ? '#F97316' : '#57534E', boxShadow: glow > 0 ? '0 0 14px #F97316' : undefined }} />
          <div className="absolute left-[6%] right-[6%] bottom-[8%] h-[4%] rounded-full" style={{ background: glow > 0 ? '#F97316' : '#57534E', boxShadow: glow > 0 ? '0 0 14px #F97316' : undefined }} />
          {inside && st !== 'out' && (
            <div className="w-[58%] aspect-square" style={{ animation: st === 'in' ? 'drop-in .5s ease-out both' : undefined, transform: st === 'open' ? 'translateY(28%) scale(1.08)' : undefined, transition: 'transform .8s ease-out' }}>
              {dish(baked)}
            </div>
          )}
          {heating && [0, 1, 2].map((k) => <span key={k} className="absolute text-[min(7vmin,40px)] pointer-events-none" style={{ left: `${20 + k * 28}%`, bottom: '14%', animation: `steam-rise 1.2s ease-out ${k * 0.3}s infinite`, opacity: 0 }}>〰️</span>)}
          {(st === 'open' || st === 'out') && [0, 1, 2].map((k) => (
            <img key={k} src="/assets/items/soup2/steam.webp" alt="" className="absolute w-[34%] pointer-events-none" style={{ left: `${10 + k * 26}%`, top: '10%', animation: `steam-rise 1.8s ease-out ${k * 0.4}s infinite`, opacity: 0 }} />
          ))}
        </div>
        <button ref={doorRef} type="button" aria-label="Дверца духовки" onClick={open}
          onPointerDown={(e) => { doorY.current = e.clientY; }}
          onPointerUp={(e) => { if (doorY.current != null && e.clientY - doorY.current > 30) open(); doorY.current = null; }}
          className="absolute left-[5%] right-[5%] top-[22%] bottom-[5%] rounded-[1.4rem]"
          style={{
            transformOrigin: '50% 100%', transform: st === 'open' || st === 'out' ? 'perspective(700px) rotateX(-78deg)' : 'none',
            transition: 'transform .7s cubic-bezier(.3,1.3,.6,1)', pointerEvents: st === 'ready' ? 'auto' : 'none',
            background: 'transparent', border: `calc(${OV} * 0.035) solid #E2E8F0`, borderTopWidth: `calc(${OV} * 0.09)`, boxShadow: '0 6px 10px rgba(0,0,0,.25), inset 0 0 0 3px rgba(255,255,255,.5)',
          }}>
          <span className="absolute left-[10%] right-[10%] rounded-full bg-[#64748B]" style={{ top: `calc(${OV} * -0.065)`, height: `calc(${OV} * 0.035)` }} />
          <span className="absolute inset-0 rounded-[0.8rem]" style={{ background: 'linear-gradient(135deg, rgba(255,255,255,.22) 0 18%, rgba(255,255,255,0) 30%, rgba(255,255,255,.12) 45%, rgba(255,255,255,0) 55%)' }} />
          {st === 'ready' && <span className="absolute -top-[30%] left-1/2 -translate-x-1/2 text-[min(10vmin,56px)] animate-bounce">🔔</span>}
        </button>
      </div>
      {!inside && (
        <div ref={peelRef} className="relative shrink-0" style={{ width: `calc(${OV} * 0.62)` }}>
          <div onPointerDown={(e) => { try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ } setDrag({ x: e.clientX, y: e.clientY }); }}
            onPointerMove={(e) => { if (drag) setDrag({ x: e.clientX, y: e.clientY }); }} onPointerUp={up} onPointerCancel={() => setDrag(null)}
            className="relative rounded-[1.6rem] p-[7%] cursor-grab touch-none" style={{ aspectRatio: '1', background: tray, boxShadow: '0 10px 18px rgba(0,0,0,.25)', opacity: drag ? 0.4 : 1 }}>
            <div className="w-full h-full pointer-events-none">{dish(false)}</div>
          </div>
        </div>
      )}
      {drag && createPortal(
        <div className="fixed z-[60] pointer-events-none" style={{ left: drag.x, top: drag.y, width: `calc(${OV} * 0.5)`, transform: 'translate(-50%,-50%) scale(1.05)', filter: 'drop-shadow(0 12px 14px rgba(0,0,0,.35))' }}>
          <div className="aspect-square">{dish(false)}</div>
        </div>,
        document.body,
      )}
      <GestureHint show={hint} kind={st === 'idle' ? 'drag' : st === 'ready' ? 'swipe' : 'hold'} target={st === 'idle' ? ovenRef : st === 'ready' ? doorRef : knobRef} from={st === 'idle' ? peelRef : undefined} />
    </div>
  );
};

// Координаты хранятся в долях тарелки, чтобы рисунок сохранился и при подаче.
export function useMovePieces<T extends {x:number;y:number}>(
  setPieces: React.Dispatch<React.SetStateAction<T[]>>, yMin:number,yMax:number,
) {
  const held=useRef<{index:number;pointer:number}|null>(null);
  const move=(e:React.PointerEvent<HTMLDivElement>)=>{
    const item=held.current;
    if(!item||item.pointer!==e.pointerId) return;
    const rect=e.currentTarget.getBoundingClientRect();
    const x=Math.max(.15,Math.min(.85,(e.clientX-rect.left)/rect.width));
    const y=Math.max(yMin,Math.min(yMax,(e.clientY-rect.top)/rect.height));
    setPieces(items=>items.map((t,i)=>i===item.index?{...t,x,y}:t));
  };
  return {
    onPointerDown(e:React.PointerEvent<HTMLDivElement>){
      const piece=(e.target as Element).closest<HTMLElement>('[data-piece]');
      if(!piece||!e.isPrimary) return;
      held.current={index:Number(piece.dataset.piece),pointer:e.pointerId};
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove:move,
    onPointerUp(e:React.PointerEvent<HTMLDivElement>){move(e);held.current=null},
    onLostPointerCapture(){held.current=null},
    onPointerCancel(){held.current=null},
  };
}
