import { useGift } from '../home/collection';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHARACTERS as ALL_HEROES, CharacterItem } from '../data/characters';
import { emotionUrl, hasEmotion } from '../data/emotionAssets';
import { pickReaction } from '../data/reactions';
import { soundEngine } from '../utils/soundEngine';
import { playVoice, sayRandom, whenVoiceIdle } from '../utils/voice';
import { ReactionHero } from './ReactionHero';
import { GestureHint } from './CookKit';

/** Общие кирпичики новых мини-игр (милкшейк, блинчики, доктор, садик…). */

export const P = (n: string) => `/assets/items/play/${n}.webp`;
export const say = (id: string, on: boolean) => playVoice(id, on);

/** Шаги миссии: звезда «готово», фраза договаривается, потом следующий шаг. Фраза шага звучит при входе. */
export function useSteps<S extends string>(steps: readonly S[], soundEnabled: boolean, voices: Partial<Record<S, string>>) {
  // dev: ?step=catch открывает игру сразу на нужном шаге (для проверки вёрстки)
  const [idx, setIdx] = useState(() => {
    if (!import.meta.env.DEV) return 0;
    const k = steps.indexOf(new URLSearchParams(location.search).get('step') as S);
    return k > 0 ? k : 0;
  });
  const step = steps[Math.min(idx, steps.length - 1)];
  const [doneFx, setDoneFx] = useState(false);
  const busy = useRef(false);
  const next = useCallback((v?: string) => {
    if (busy.current) return;
    busy.current = true;
    soundEngine.playGameOk(soundEnabled);
    setDoneFx(true);
    if (v) window.setTimeout(() => playVoice(v, soundEnabled), 150);
    window.setTimeout(() => whenVoiceIdle(() => {
      setDoneFx(false);
      busy.current = false;
      setIdx((i) => Math.min(i + 1, steps.length - 1));
    }), 900);
  }, [soundEnabled, steps.length]);
  useEffect(() => {
    const v = voices[step];
    if (v) playVoice(v, soundEnabled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, idx]);
  const restart = useCallback(() => { busy.current = false; setDoneFx(false); setIdx(0); }, []);
  return { idx, step, doneFx, next, restart, setIdx };
}

/** Держать палец: пока держим — каждый кадр вызывается onTick(dt, секунды). */
export function useHold(active: boolean, onTick: (dt: number) => void) {
  const [holding, setHolding] = useState(false);
  const tickRef = useRef(onTick);
  tickRef.current = onTick;
  useEffect(() => {
    if (!holding || !active) return;
    let raf = 0;
    let last = performance.now();
    const f = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      tickRef.current(dt);
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    const up = () => setHolding(false);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, [holding, active]);
  useEffect(() => { if (!active) setHolding(false); }, [active]);
  const bind = {
    onPointerDown: (e: React.PointerEvent) => { if (!active) return; e.preventDefault(); setHolding(true); },
    style: { touchAction: 'none' as const },
  };
  return { holding: holding && active, bind, stop: () => setHolding(false) };
}

/** «Потереть»: копит пройденный пальцем путь (в долях ширины элемента). onRub(доля, точка 0..1). */
export function useRub(active: boolean, onRub: (amount: number, p: { x: number; y: number }) => void, tapDistance = 0) {
  // A short tap can count as one stroke. Cancelled or moving pointers never get the bonus.
  const distance = useRef(0);
  const last = useRef<{ x: number; y: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const pt = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const bind = {
    ref,
    onPointerDown: (e: React.PointerEvent) => {
      if (!active || !e.isPrimary || e.button !== 0) return;
      distance.current = 0;
      try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
      last.current = pt(e);
      onRub(0, last.current);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!active || !e.isPrimary || !last.current) return;
      const p = pt(e);
      const d = Math.hypot(p.x - last.current.x, p.y - last.current.y);
      if (d > 0.01) { distance.current += d; onRub(d, p); last.current = p; }
    },
    onPointerUp: (e?: React.PointerEvent) => {
      if (e && !e.isPrimary) return;
      const end = last.current;
      last.current = null;
      if (end && active && distance.current < .06 && tapDistance) onRub(tapDistance, end);
    },
    onPointerCancel: () => { last.current = null; },
    style: { touchAction: 'none' as const },
  };
  return bind;
}

/**
 * «Проявить картинку пальчиком»: холст поверх коробки boxRef; reveal(p) рисует кусочек картинки под пальцем (p — 0..1 в коробке).
 * Возвращает долю закрашенной картинки (по непрозрачным местам). active — пока шаг идёт.
 */
export function useReveal(src: string, active: boolean, opts: { radius?: number; fallback?: string } = {}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement | null>(null);
  const grid = useRef<{ cells: [number, number][]; hit: Set<number> }>({ cells: [], hit: new Set() });
  const [pct, setPct] = useState(0);
  const R = opts.radius ?? 0.13;
  useEffect(() => {
    if (!active) return;
    grid.current = { cells: [], hit: new Set() };
    setPct(0);
    const im = new Image();
    im.onerror = () => { if (opts.fallback && !im.dataset.fb) { im.dataset.fb = '1'; im.src = opts.fallback; } };
    im.onload = () => {
      img.current = im;
      const c = canvasRef.current, box = boxRef.current; if (!c || !box) return;
      const r = box.getBoundingClientRect();
      c.width = Math.max(10, Math.round(r.width * 2)); c.height = Math.max(10, Math.round(r.height * 2));
      c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
      const off = document.createElement('canvas'); off.width = 48; off.height = Math.max(4, Math.round(48 * c.height / c.width));
      const o = off.getContext('2d')!; o.drawImage(im, 0, 0, off.width, off.height);
      const d = o.getImageData(0, 0, off.width, off.height).data;
      const cells: [number, number][] = [];
      for (let y = 1; y < off.height; y += 2) for (let x = 1; x < off.width; x += 2) if (d[(y * off.width + x) * 4 + 3] > 60) cells.push([x / off.width, y / off.height]);
      grid.current.cells = cells;
    };
    im.src = src;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, active]);
  /** tint — перекрасить узор под пальцем в этот цвет (форма и тени узора сохраняются). */
  const reveal = (p: { x: number; y: number }, tint?: string) => {
    const c = canvasRef.current, im = img.current; if (!c || !im) return 0;
    const ctx = c.getContext('2d')!;
    ctx.save(); ctx.beginPath(); ctx.arc(p.x * c.width, p.y * c.height, R * c.width, 0, Math.PI * 2); ctx.clip();
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(im, 0, 0, c.width, c.height);
    if (tint) { ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = 0.62; ctx.fillStyle = tint; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.restore();
    const g = grid.current, asp = c.height / c.width;
    g.cells.forEach(([cx, cy], i) => { if (!g.hit.has(i) && Math.hypot(cx - p.x, (cy - p.y) * asp) < R) g.hit.add(i); });
    const v = g.cells.length ? g.hit.size / g.cells.length : 0;
    setPct(v);
    return v;
  };
  const fill = () => { const c = canvasRef.current, im = img.current; if (c && im) c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height); setPct(1); };
  /** точка события в долях коробки */
  const at = (e: { clientX: number; clientY: number }) => {
    const r = boxRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  return { canvasRef, boxRef, reveal, fill, at, pct };
}

/** Лицо героя с эмоцией (sad, joy, sleepy…), круглое. */
export const HeroFace: React.FC<{ hero: CharacterItem; emotion?: string; size: string; className?: string; children?: React.ReactNode }> = ({ hero, emotion, size, className = '', children }) => (
  <div className={`relative rounded-full overflow-hidden border-[6px] border-white shadow-2xl ${className}`} style={{ width: size, height: size, background: hero.accentBg }}>
    <img src={emotion && hasEmotion(hero.id, emotion) ? emotionUrl(hero.id, emotion) : hero.imageSrc} alt="" draggable={false}
      className="w-full h-full object-cover object-top pointer-events-none" />
    {children}
  </div>
);

/** Финал не-едовой игры: герой радуется (анимация реакции), звёзды и «ещё раз». */
export const Celebrate: React.FC<{ hero: CharacterItem; runKey: number; soundEnabled: boolean; onRestart: () => void; children?: React.ReactNode }> = ({ hero, runKey, soundEnabled, onRestart, children }) => {
  const reaction = useMemo(() => pickReaction('cake', hero.id), [runKey, hero.id]);
  useGift(true);
  useEffect(() => {
    soundEngine.playGameReward(soundEnabled);
    const t = window.setTimeout(() => sayRandom('win', 6, soundEnabled), 2600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey]);
  return (
    <div className="flex flex-col items-center gap-[2vmin]">
      <div className="relative rounded-full overflow-hidden border-[6px] border-white shadow-2xl" style={{ width: 'min(40vmin, 340px)', height: 'min(40vmin, 340px)', background: hero.accentBg }}>
        <ReactionHero character={hero} reaction={reaction} runKey={`c-${runKey}`} />
      </div>
      {children}
      <div className="text-[7vmin] animate-bounce">⭐⭐⭐</div>
      <button type="button" aria-label="Ещё раз" onClick={onRestart}
        className="rounded-full bg-white shadow-xl flex items-center justify-center active:scale-90 transition-transform"
        style={{ width: 'min(15vmin, 120px)', height: 'min(15vmin, 120px)', fontSize: 'min(8vmin, 64px)' }}>🔄</button>
    </div>
  );
};

/** Случайный герой (кроме текущего). */
export const randomHero = (all: CharacterItem[], exceptId?: string) => {
  const pool = all.filter((c) => c.id !== exceptId);
  return pool[Math.floor(Math.random() * pool.length)];
};

export const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);

/** Плита-варочная панель (вид чуть сверху): посуда стоит на конфорке. burnerX — где центр конфорки (%), под дном посуды. */
export const Stove: React.FC<{ width: string; on?: boolean; burnerX?: number; children?: React.ReactNode; knob?: React.ReactNode }> = ({ width, on = true, burnerX = 50, children, knob }) => (
  <div className="relative flex flex-col items-center" style={{ width }}>
    <div className="cafe-burner" data-hot={on} style={{height: `calc(${width} * .42)`}}>
      <i style={{left:burnerX+'%'}}/>
    </div>
    {on&&<div className="cafe-steam" style={{left:burnerX+'%'}}><i/><i/><i/></div>}
    <div className="relative z-10 w-full flex justify-center" style={{ paddingBottom: `calc(${width} * 0.12)` }}>{children}</div>
    {/* ручка поверх посуды, чтобы её можно было нажать */}
    {knob && <div className="absolute left-0 right-0 bottom-0 z-20 pointer-events-none [&>*]:pointer-events-auto" style={{ height: `calc(${width} * 0.36)` }}>{knob}</div>}
  </div>
);

/**
 * «Тук-тук!»: в начале игры с другом — стучат в дверь, ребёнок открывает её, выглядывает случайный друг и называет себя.
 * children(friend, newRound) — игра с этим другом; newRound() — следующий раунд с новым другом (снова стук в дверь).
 */
export const FriendVisit: React.FC<{ initial: CharacterItem; soundEnabled: boolean; children: (friend: CharacterItem, newRound: () => void) => React.ReactNode }> = ({ initial, soundEnabled, children }) => {
  const [friend, setFriend] = useState<CharacterItem>(initial);
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<'knock' | 'open' | 'play'>('knock');
  const doorRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (phase !== 'knock') return;
    const knock = () => { soundEngine.playGamePop(soundEnabled, 0); window.setTimeout(() => soundEngine.playGamePop(soundEnabled, 0), 180); };
    knock();
    const v = window.setTimeout(() => playVoice('knock', soundEnabled, undefined, 'replace'), 500);
    const t = window.setInterval(knock, 2600);
    return () => { window.clearInterval(t); window.clearTimeout(v); };
  }, [phase, round, soundEnabled]);
  const open = () => {
    if (phase !== 'knock') return;
    setPhase('open');
    soundEngine.playGameOk(soundEnabled);
    window.setTimeout(() => playVoice(`hero_${friend.id}`, soundEnabled, undefined, 'replace'), 450);
    window.setTimeout(() => whenVoiceIdle(() => window.setTimeout(() => setPhase('play'), 500)), 1300);
  };
  const newRound = () => { setFriend((f) => randomHero(ALL_HEROES,f.id)); setRound((r) => r + 1); setPhase('knock'); };
  if (phase === 'play') return <React.Fragment key={round}>{children(friend, newRound)}</React.Fragment>;
  const D = 'min(62vh, 480px)';
  return (
    <div className="fixed inset-0 z-[25] flex items-center justify-center" style={{ background: "linear-gradient(#fff4,#ffe4b633),url('/assets/design/bg/playroom.webp') center / cover" }}>
      <div className="relative" style={{ height: D, width: `calc(${D} * 0.62)`, perspective: '900px' }}>
        {/* проём и друг за дверью */}
        <div className="absolute inset-0 rounded-t-[45%] overflow-hidden" style={{ background: 'radial-gradient(circle at 50% 40%, #FFF7D6, #FCD34D 60%, #F59E0B)', boxShadow: 'inset 0 0 30px rgba(0,0,0,.3)' }}>
          {phase === 'open' && (
            <div className="absolute inset-0 flex items-end justify-center pb-[12%] animate-pop-in">
              <HeroFace hero={friend} emotion="joy" size={`calc(${D} * 0.5)`} className="animate-[bob_1.2s_ease-in-out_infinite]" />
            </div>
          )}
        </div>
        {/* дверь */}
        <button ref={doorRef} type="button" aria-label="Дверь" onClick={open}
          className={`absolute inset-0 rounded-t-[45%] origin-left transition-transform duration-700 ${phase === 'knock' ? 'animate-[wiggle_0.35s_ease-in-out_2]' : ''}`}
          style={{ transform: phase === 'open' ? 'rotateY(-105deg)' : 'rotateY(0deg)', background: 'linear-gradient(120deg,#ffb192,#ff7198 48%,#de4977)', border: '8px solid #ffe6a4', boxShadow: '0 20px 30px rgba(0,0,0,.35)' }}>
          <span className="absolute left-[12%] right-[12%] top-[14%] h-[30%] rounded-t-[40%] border-[6px] border-[#ffc980]" />
          <span className="absolute left-[12%] right-[12%] top-[52%] h-[34%] rounded-lg border-[6px] border-[#ffc980]" />
          <img alt="" src="/assets/items/accessories/heart_sticker.webp" className="absolute left-[33%] w-[34%] top-[18%] pointer-events-none"/>
          <span className="absolute right-[10%] top-[52%] w-[12%] aspect-square rounded-full bg-[#FCD34D] shadow-md" />
        </button>
        {phase === 'knock' && <span className="absolute -right-[30%] top-[10%] text-[8vmin] animate-bounce pointer-events-none">❓</span>}
      </div>
      <GestureHint show={phase === 'knock'} kind="tap" target={doorRef} />
    </div>
  );
};

/** Значок «подуй!»: микрофон с ветерком, растёт, когда ребёнок дует. Показывается, только если микрофон работает. */
export const BlowBadge: React.FC<{ status: string; level: number; className?: string; style?: React.CSSProperties }> = ({ status, level, className = '', style }) => {
  if (status !== 'on') return null;
  return (
    <div className={`pointer-events-none flex items-center justify-center rounded-full bg-white/90 shadow-xl ${className}`}
      style={{ width: 'min(13vmin, 104px)', height: 'min(13vmin, 104px)', transform: `scale(${1 + level * 0.5})`, transition: 'transform .1s', boxShadow: level > 0 ? `0 0 0 ${6 + level * 14}px rgba(56,189,248,.35)` : undefined, ...style }}>
      <span style={{ fontSize: 'min(7vmin, 56px)' }} className={level > 0 ? 'animate-[wiggle_0.3s_infinite]' : 'animate-pulse'}>🌬️</span>
    </div>
  );
};
