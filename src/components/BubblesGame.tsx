import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gift, RotateCw, Search } from 'lucide-react';
import {
  BUBBLE_SPRITE_POOL,
  MAX_GAME_LEVELS,
  MiniGameAssetItem,
  recordRoundComplete,
} from '../data/miniGamesData';
import { soundEngine } from '../utils/soundEngine';
import { sayName } from '../utils/nameVoice';
import { useBlow } from '../utils/useBlow';
import { BlowBadge } from './PlayKit';
import {
  IdleHandPointer,
  RoundReplayOverlay,
} from './MiniGameShell';

interface BubblesGameProps {
  soundEnabled: boolean;
}

type BubbleKind = 'normal' | 'double' | 'big' | 'rainbow' | 'empty';
type BubblePlayMode = 'free' | 'goal';

interface ActiveBubble {
  id: number;
  kind: BubbleKind;
  hp: number;
  maxHp: number;
  x0: number;
  x: number;
  y: number;
  r: number;
  speed: number;
  amp: number;
  freq: number;
  phase: number;
  hue: number;
  sprite: MiniGameAssetItem | null;
  crackSeed: number;
  spawnScale: number;
}

interface BurstParticle {
  active: boolean;
  kind: 'drop' | 'ring' | 'spark';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  maxR: number;
  alpha: number;
  hue: number;
}

interface FlyingSprite {
  active: boolean;
  sprite: MiniGameAssetItem;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  progress: number;
}

const MAX_PARTICLES = 300;

function getBubbleLevelConfig(level: number): {
  maxOnScreen: number;
  minRadius: number;
  maxRadius: number;
  speedRange: [number, number];
  types: BubbleKind[];
  goalTargetCount: number;
} {
  if (level <= 1) {
    return {
      maxOnScreen: 5,
      minRadius: 56,
      maxRadius: 76,
      speedRange: [38, 56],
      types: ['normal', 'normal', 'normal', 'empty'],
      goalTargetCount: 3,
    };
  }
  if (level === 2) {
    return {
      maxOnScreen: 6,
      minRadius: 50,
      maxRadius: 70,
      speedRange: [44, 66],
      types: ['normal', 'normal', 'double', 'big', 'empty'],
      goalTargetCount: 4,
    };
  }
  if (level === 3) {
    return {
      maxOnScreen: 8,
      minRadius: 46,
      maxRadius: 66,
      speedRange: [48, 74],
      types: ['normal', 'double', 'big', 'rainbow', 'empty'],
      goalTargetCount: 4,
    };
  }
  return {
    maxOnScreen: 10,
    minRadius: 42,
    maxRadius: 62,
    speedRange: [54, 82],
    types: ['normal', 'double', 'big', 'rainbow', 'empty'],
    goalTargetCount: 5,
  };
}

export const BubblesGame: React.FC<BubblesGameProps> = ({ soundEnabled }) => {
  // Только самый сложный уровень — выбор сложности убран
  const level = MAX_GAME_LEVELS.bubbles;
  const finishTimer = useRef<number | undefined>(undefined);
  useEffect(()=>()=>window.clearTimeout(finishTimer.current),[]);
  const [playMode, setPlayMode] = useState<BubblePlayMode>('free');
  const [goalItem, setGoalItem] = useState<MiniGameAssetItem>(BUBBLE_SPRITE_POOL[0]);
  const progress=useRef(0);
  const [progressCount,setProgressCount]=useState(0);
  const [collected, setCollected] = useState<MiniGameAssetItem[]>([]);
  const [roundDone, setRoundDone] = useState(false);
  const [idleHintPos, setIdleHintPos] = useState<{ x: number; y: number } | null>(null);

  const cfg = useMemo(() => getBubbleLevelConfig(level), [level]);
  const targetGoalCount = playMode === 'free' ? 12 : cfg.goalTargetCount;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const shelfRef = useRef<HTMLDivElement | null>(null);

  const bubblesRef = useRef<ActiveBubble[]>([]);
  const particlesRef = useRef<BurstParticle[]>(
    Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      kind: 'drop',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      r: 4,
      maxR: 40,
      alpha: 0,
      hue: 200,
    }))
  );
  const flyingRef = useRef<FlyingSprite[]>([]);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());

  const nextIdRef = useRef(1);
  const spawnAccumRef = useRef(0);
  // подуть в микрофон — из палочки вылетают новые пузыри
  const blowRef = useRef({ lv: 0, at: 0, acc: 0 });
  const mic = useBlow(true, (lv) => { blowRef.current.lv = lv; blowRef.current.at = performance.now(); });
  const streakCountRef = useRef(0);
  const lastPopAtRef = useRef(performance.now());
  const hintAt = useRef(0);
  const rewardTriggeredRef = useRef(false);

  const soundEnabledRef = useRef(soundEnabled);
  const playModeRef = useRef(playMode);
  const goalItemRef = useRef(goalItem);
  const cfgRef = useRef(cfg);


  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);
  useEffect(() => {
    playModeRef.current = playMode;
  }, [playMode]);
  useEffect(() => {
    goalItemRef.current = goalItem;
  }, [goalItem]);
  useEffect(() => {
    cfgRef.current = cfg;
  }, [cfg]);


  // Preload sprite images lazily into cache
  const getCachedImage = useCallback((src: string): HTMLImageElement | null => {
    const cache = imageCacheRef.current;
    let img = cache.get(src);
    if (!img) {
      img = new Image();
      img.src = src;
      cache.set(src, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
  }, []);

  useEffect(() => {
    BUBBLE_SPRITE_POOL.slice(0, 32).forEach((s) => {
      getCachedImage(s.src);
    });
  }, [getCachedImage]);

  const startRound = useCallback(
    (mode: BubblePlayMode) => {
      window.clearTimeout(finishTimer.current);
      activePointersRef.current.clear();
      spawnAccumRef.current=0;
      setPlayMode(mode);
      bubblesRef.current = [];
      flyingRef.current = [];
      for (const p of particlesRef.current) p.active = false;
      rewardTriggeredRef.current = false;
      streakCountRef.current = 0;
      lastPopAtRef.current = performance.now();
      setIdleHintPos(null);
      setRoundDone(false);
      progress.current=0;
      setProgressCount(0);
      setCollected([]);

      const nextGoal = mode==='goal' && playModeRef.current==='free' ? goalItemRef.current :
        BUBBLE_SPRITE_POOL[Math.floor(Math.random() * BUBBLE_SPRITE_POOL.length)];
      setGoalItem(nextGoal);
      goalItemRef.current = nextGoal;
      playModeRef.current = mode;

    },
    []
  );

  useEffect(() => {
    startRound(playMode);
    // Initialize first round on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const spawnBurst = useCallback((x: number, y: number, r: number, hue: number, big: boolean) => {
    const pool = particlesRef.current;
    let spawned = 0;
    const dropTarget = big ? 18 : 12;
    let ringDone = false;

    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (p.active) continue;
      if (!ringDone) {
        p.active = true;
        p.kind = 'ring';
        p.x = x;
        p.y = y;
        p.vx = 0;
        p.vy = 0;
        p.r = r * 0.72;
        p.maxR = r * 1.65;
        p.alpha = 0.85;
        p.hue = hue;
        ringDone = true;
      } else if (spawned < dropTarget) {
        const ang = (Math.PI * 2 * spawned) / dropTarget + Math.random() * 0.35;
        const spd = (big ? 2.8 : 1.9) + Math.random() * 3.1;
        p.active = true;
        p.kind = spawned % 3 === 0 ? 'spark' : 'drop';
        p.x = x + Math.cos(ang) * r * 0.45;
        p.y = y + Math.sin(ang) * r * 0.45;
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd - 0.8;
        p.r = (big ? 5.5 : 4) + Math.random() * 4.5;
        p.maxR = 0;
        p.alpha = 0.95;
        p.hue = (hue + spawned * 22) % 360;
        spawned++;
      } else {
        break;
      }
    }
  }, []);

  const finishRound = useCallback(() => {
    if (rewardTriggeredRef.current) return;
    rewardTriggeredRef.current = true;
    recordRoundComplete('bubbles', true);
    finishTimer.current=window.setTimeout(() => {
      setRoundDone(true);
    }, 450);
  }, []);

  const popBubble = useCallback(
    (bubble: ActiveBubble, isChainOrDemo = false) => {
      if(rewardTriggeredRef.current)return;
      const now = performance.now();
      if (!isChainOrDemo) {
        if (now - lastPopAtRef.current < 1200) {
          streakCountRef.current += 1;
        } else {
          streakCountRef.current = 0;
        }
        lastPopAtRef.current = now;
        setIdleHintPos(null);
      }

      if (bubble.hp > 1 && !isChainOrDemo) {
        bubble.hp -= 1;
        soundEngine.playGamePop(soundEnabledRef.current, streakCountRef.current);
        spawnBurst(bubble.x, bubble.y, bubble.r * 0.65, bubble.hue, false);
        return;
      }

      // Remove bubble
      bubblesRef.current = bubblesRef.current.filter((b) => b.id !== bubble.id);
      spawnBurst(bubble.x, bubble.y, bubble.r, bubble.hue, bubble.kind === 'big');
      soundEngine.playGamePop(soundEnabledRef.current, streakCountRef.current);

      if (bubble.sprite) {
        const sprite = bubble.sprite;
        if(!isChainOrDemo && soundEnabledRef.current)sayName(sprite.label); // название предмета при лопании
        const canvasEl = canvasRef.current;
        const shelfEl = shelfRef.current;
        let endX = canvasEl ? canvasEl.clientWidth * 0.5 : 200;
        let endY = canvasEl ? canvasEl.clientHeight - 28 : 420;
        if (canvasEl && shelfEl) {
          const cr = canvasEl.getBoundingClientRect();
          const sr = shelfEl.getBoundingClientRect();
          endX = sr.left - cr.left + sr.width * 0.5;
          endY = sr.top - cr.top + sr.height * 0.45;
        }
        flyingRef.current.push({
          active: true,
          sprite,
          startX: bubble.x,
          startY: bubble.y,
          endX,
          endY,
          progress: 0,
        });
        if(playModeRef.current==='free' && (!isChainOrDemo||bubble.kind==='rainbow'))setCollected(prev=>[...prev.slice(-11),sprite]);
      }

      // Rainbow bubble chains nearby bubbles within 180px
      if (bubble.kind === 'rainbow') {
        const neighbors = bubblesRef.current.filter(
          (other) => Math.hypot(other.x - bubble.x, other.y - bubble.y) <= 180
        );
        neighbors.forEach((n, idx) => {
          window.setTimeout(() => {
            if (bubblesRef.current.some((b) => b.id === n.id)) {
              popBubble(n, true);
            }
          }, (idx + 1) * 55);
        });
      }

      const searching=playModeRef.current==='goal';
      const scored=searching ? bubble.sprite?.id===goalItemRef.current.id : !isChainOrDemo||bubble.kind==='rainbow';
      if(scored){
        if(searching)soundEngine.playGameOk(soundEnabledRef.current,streakCountRef.current);
        progress.current++;
        setProgressCount(progress.current);
        if(progress.current>=(searching?cfgRef.current.goalTargetCount:12))finishRound();
      }
    },
    [finishRound, spawnBurst]
  );

  // Main 60fps Canvas loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const spawnBubble = (w: number, h: number) => {
      const c = cfgRef.current;
      if (bubblesRef.current.length >= c.maxOnScreen) return;
      const filled = c.types.filter((t) => t !== 'empty'); // пустых пузырей нет
      const kind = playModeRef.current==='goal'?'normal':filled[Math.floor(Math.random() * filled.length)];
      const baseR = c.minRadius + Math.random() * (c.maxRadius - c.minRadius);
      const r = Math.min(w*.145,h*.19,kind === 'big' ? Math.min(94, baseR * 1.45) : baseR);
      const existing=bubblesRef.current;
      const count=existing.length;
      const open=(x:number,y:number)=>existing.every(b=>Math.hypot(b.x-x,b.y-y)>r+b.r+8);
      // First serve three widely spaced bubbles, then find a clear patch of sky.
      let x=w*.5, y=h*.35;
      if(count){
        x=count===1?w*.22:w*.78;
        y=h*.68;
        if(count>=3||!open(x,y)){
          let found=false;
          for(let attempt=0;attempt<24;attempt++){
            x=r+8+Math.random()*(w-2*r-16);
            y=attempt<10?h-r:h*.28+Math.random()*h*.56;
            if(open(x,y)){found=true;break}
          }
          if(!found)return;
        }
      }

      let sprite: MiniGameAssetItem | null = null;
      {
        if (playModeRef.current === 'goal' && (!bubblesRef.current.some(b=>b.sprite?.id===goalItemRef.current.id)||(count>=3 && Math.random() < 0.32))) {
          sprite = goalItemRef.current;
        } else {
          sprite =
            BUBBLE_SPRITE_POOL[Math.floor(Math.random() * BUBBLE_SPRITE_POOL.length)];
        }
        getCachedImage(sprite.src);
      }

      const [minSpd, maxSpd] = c.speedRange;
      const spd = (minSpd + maxSpd) * .25; // медленнее, чтобы успеть рассмотреть
      const hp = kind === 'double' ? 2 : 1;

      bubblesRef.current.push({
        id: nextIdRef.current++,
        kind,
        hp,
        maxHp: hp,
        x0:x,
        x,
        y,
        r,
        speed: spd,
        amp: 6 + Math.random() * 10,
        freq: 0.9 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
        hue: Math.floor(Math.random() * 360),
        sprite,
        crackSeed: Math.random() * Math.PI * 2,
        spawnScale: 0.25,
      });
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const canvas = canvasRef.current;
      const wrap = wrapRef.current;
      if (canvas && wrap) {
        const rect = wrap.getBoundingClientRect();
        const w = Math.max(1, Math.floor(rect.width));
        const h = Math.max(1, Math.floor(rect.height));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);

          if(bubblesRef.current.some(b=>b.r>Math.min(w*.15,h*.2)))bubblesRef.current=[];
          // Recycle bubbles when they reach the sky so they never stack at the top.
          bubblesRef.current=bubblesRef.current.filter(b=>b.y > -b.r && b.y<h+b.r && b.x0<w);
          // Spawn bubbles smoothly
          spawnAccumRef.current += dt;
          if (spawnAccumRef.current >= 0.72 && !rewardTriggeredRef.current) {
            spawnAccumRef.current = 0;
            spawnBubble(w, h);
          }
          // дуют в микрофон — пузыри идут чаще (больше обычного лимита на экране)
          const bl = blowRef.current;
          if (now - bl.at < 150 && !rewardTriggeredRef.current) {
            bl.acc += dt * (2 + bl.lv * 8);
            while (bl.acc >= 1) {
              bl.acc -= 1;
              const c = cfgRef.current;
              const saved = c.maxOnScreen;
              c.maxOnScreen = saved + 6;
              spawnBubble(w, h);
              c.maxOnScreen = saved;
            }
          }
          // Pre-seed at start so stage is never barren
          if (bubblesRef.current.length < 3 && !rewardTriggeredRef.current && spawnAccumRef.current>.08) {
            spawnBubble(w, h);
          }

          const tSec = now / 1000;
          const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

          // Update & draw bubbles
          for (const b of bubblesRef.current) {
            b.spawnScale = Math.min(1, b.spawnScale + dt * 4);
            b.y -= b.speed * dt;
            const sway = reduceMotion ? 0 : Math.sin(tSec * b.freq + b.phase) * b.amp;
            b.x = Math.min(w - b.r - 8, Math.max(b.r + 8, b.x0 + sway));

            const drawR = b.r * b.spawnScale;
            const displayHue = b.kind === 'rainbow' ? (b.hue + tSec * 90) % 360 : b.hue;

            ctx.save();
            ctx.translate(b.x, b.y);

            // Soft iridescent soap fill
            const grad = ctx.createRadialGradient(
              -drawR * 0.28,
              -drawR * 0.28,
              drawR * 0.12,
              0,
              0,
              drawR
            );
            grad.addColorStop(0, 'rgba(255,255,255,0.68)');
            grad.addColorStop(0.58, `hsla(${displayHue}, 85%, 84%, 0.22)`);
            grad.addColorStop(
              0.88,
              b.kind === 'rainbow'
                ? `hsla(${(displayHue + 120) % 360}, 92%, 72%, 0.45)`
                : `hsla(${(displayHue + 50) % 360}, 85%, 76%, 0.38)`
            );
            grad.addColorStop(1, 'rgba(255,255,255,0.86)');

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(0, 0, drawR, 0, Math.PI * 2);
            ctx.fill();

            // Rim stroke
            ctx.lineWidth = b.kind === 'double' ? 4.5 : b.kind === 'rainbow' ? 3.5 : 2.5;
            ctx.strokeStyle =
              b.kind === 'rainbow'
                ? `hsla(${(displayHue + 60) % 360}, 95%, 64%, 0.92)`
                : 'rgba(255,255,255,0.9)';
            ctx.stroke();

            // Extra inner ring for double-tap bubble
            if (b.kind === 'double' && b.hp === 2) {
              ctx.lineWidth = 2;
              ctx.strokeStyle = `hsla(${displayHue}, 80%, 72%, 0.65)`;
              ctx.beginPath();
              ctx.arc(0, 0, Math.max(1,drawR - 6), 0, Math.PI * 2);
              ctx.stroke();
            }

            const picture=b.sprite && (playModeRef.current==='goal'||b.hp<b.maxHp) && getCachedImage(b.sprite.src);
            if(picture){
              const side=drawR*1.35;
              ctx.drawImage(picture,-side/2,-side/2,side,side);
            }else{
              ctx.fillStyle='rgba(255,255,255,.94)';
              ctx.font=`900 ${Math.round(drawR*1.07)}px sans-serif`;
              ctx.textAlign='center';
              ctx.textBaseline='middle';
              ctx.lineWidth=drawR*.09;
              ctx.strokeStyle=`hsl(${displayHue},76%,47%)`;
              ctx.strokeText('?',0,4);
              ctx.fillText('?',0,4);
            }

            // Glossy curved specular highlight
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            ctx.beginPath();
            ctx.ellipse(-drawR * 0.38, -drawR * 0.38, drawR * 0.24, drawR * 0.12, -Math.PI / 4, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
          }

          // Update & draw flying captured sprites into bottom shelf
          const stillFlying: FlyingSprite[] = [];
          for (const f of flyingRef.current) {
            f.progress += dt * 1.0; // медленнее: предмет можно рассмотреть
            if (f.progress >= 1) continue;
            stillFlying.push(f);
            const t = f.progress;
            const px = f.startX + (f.endX - f.startX) * t;
            const py =
              f.startY + (f.endY - f.startY) * t - Math.sin(t * Math.PI) * 56;
            const img = getCachedImage(f.sprite.src);
            if (img) {
              const sz = 52 * (1 - t * 0.35);
              ctx.save();
              ctx.globalAlpha = 1 - t * 0.2;
              ctx.drawImage(img, px - sz / 2, py - sz / 2, sz, sz);
              ctx.restore();
            }
          }
          flyingRef.current = stillFlying;

          // Update & draw pooled burst particles
          for (const p of particlesRef.current) {
            if (!p.active) continue;
            if (p.kind === 'ring') {
              p.r += (p.maxR - p.r) * Math.min(1, dt * 11);
              p.alpha -= dt * 2.6;
              if (p.alpha <= 0.02) {
                p.active = false;
                continue;
              }
              ctx.save();
              ctx.globalAlpha = p.alpha;
              ctx.strokeStyle = `hsla(${p.hue}, 85%, 68%, 0.9)`;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            } else {
              p.x += p.vx;
              p.y += p.vy;
              p.vy += 0.08;
              p.alpha -= dt * 1.9;
              if (p.alpha <= 0.02) {
                p.active = false;
                continue;
              }
              ctx.save();
              ctx.globalAlpha = p.alpha;
              ctx.fillStyle = `hsla(${p.hue}, 90%, 65%, 0.95)`;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }

          if (!rewardTriggeredRef.current && now-lastPopAtRef.current>4500 && now-hintAt.current>80) {
            hintAt.current=now;
            const candidate=bubblesRef.current.find(b=>b.y>b.r&&b.y<h-b.r&&
              (playModeRef.current==='free'||b.sprite?.id===goalItemRef.current.id));
            setIdleHintPos(candidate?{x:candidate.x,y:candidate.y}:null);
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [getCachedImage, popBubble, spawnBurst]);

  function stroke(e:React.PointerEvent<HTMLCanvasElement>){
    const from=activePointersRef.current.get(e.pointerId);
    if(!from||rewardTriggeredRef.current)return;
    const rect=e.currentTarget.getBoundingClientRect();
    const dx=e.clientX-from.x,dy=e.clientY-from.y;
    const length=dx*dx+dy*dy;
    const hits=bubblesRef.current.map(b=>{
      const x=b.x+rect.left-from.x,y=b.y+rect.top-from.y;
      const t=Math.max(0,Math.min(1,(x*dx+y*dy)/(length||1)));
      return {b,distance:Math.hypot(x-t*dx,y-t*dy)};
    }).filter(h=>h.distance<=h.b.r+10).sort((a,b)=>a.distance-b.distance);
    for(const {b} of hits.slice(0,length>400?hits.length:1))popBubble(b);
    activePointersRef.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
  }



  return (
    <div className="bubble-park">
      <div className="bubble-menu">
        <button aria-label="Сюрпризы" aria-pressed={playMode==='free'} onClick={()=>{if(playMode!=='free')startRound('free')}}><Gift/></button>
        <button aria-label={'Найди — '+goalItem.label} aria-pressed={playMode==='goal'} onClick={()=>{
          if(playMode==='free')startRound('goal');
          if(soundEnabled)sayName(goalItem.label);
        }}><Search/><img src={goalItem.src} alt=""/></button>
        <button
          type="button"
          onClick={() => {
            soundEngine.playGamePop(soundEnabled, 3);
            startRound(playMode);
          }}
          aria-label="Начать заново"
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#FF7A1A] hover:bg-[#F97316] border-2 border-white text-white shadow-[0_4px_0_#C2410C] active:translate-y-0.5 flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
        >
          <RotateCw className="w-6 h-6 sm:w-7 sm:h-7 stroke-[2.6]" />
        </button>
      </div>

      {/* Main Canvas Stage */}
      <div ref={wrapRef} className="relative flex-1 w-full min-h-0">
        <BlowBadge status={mic.status} level={mic.level} className="absolute left-3 bottom-3 z-20" />
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            e.preventDefault();
            activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            e.currentTarget.setPointerCapture(e.pointerId);
            stroke(e);
          }}
          onPointerMove={stroke}
          onLostPointerCapture={e=>activePointersRef.current.delete(e.pointerId)}
          onPointerUp={(e) => {
            const previous=activePointersRef.current.get(e.pointerId);
            if(previous&&Math.hypot(previous.x-e.clientX,previous.y-e.clientY)>12)stroke(e);
            activePointersRef.current.delete(e.pointerId);
          }}
          onPointerCancel={(e) => {
            activePointersRef.current.delete(e.pointerId);
          }}
          className="w-full h-full block touch-none cursor-pointer"
        />

        {idleHintPos && !roundDone && (
          <div
            style={{ left: idleHintPos.x, top: idleHintPos.y }}
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          >
            <IdleHandPointer />
          </div>
        )}
      </div>

      {/* Bottom Cloud Collection Shelf */}
      <div
        ref={shelfRef}
        className="w-full px-3 pb-2.5 pt-1 z-20 shrink-0"
      >
        <div className="bubble-prizes" aria-label="Собрано" role="progressbar" aria-valuenow={progressCount} aria-valuemax={targetGoalCount}>
          {Array.from({length:targetGoalCount},(_,i)=>{
            const item=playMode==='goal'?goalItem:collected[i];
            return <span key={i} data-filled={i<progressCount}>
              {item&&<img src={item.src} alt={item.label}/>}
            </span>
          })}
        </div>
      </div>

      {/* Round Replay Overlay */}
      <RoundReplayOverlay
        open={roundDone}
        soundEnabled={soundEnabled}
        onReplay={() => startRound(playMode)}
      />
    </div>
  );
};
