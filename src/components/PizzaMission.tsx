import { wishes } from '../utils/wishes';
import type { CharacterItem } from '../data/characters';
import { Dough3D } from './Dough3D';
import { createPortal } from 'react-dom';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Heart, Smile, Undo2, Flame, Flower2 } from 'lucide-react';
import { PizzaToppingId, PIZZA_TOPPINGS } from '../data/kitchenData';
import { getPizzaSauceAssetUrl, getPizzaToppingAssetUrl } from '../utils/itemAssets';
import { soundEngine } from '../utils/soundEngine';
import { playVoice } from '../utils/voice';
import { Counter, FinishOrder } from './Pizzeria';
import { passengerContext } from './PrincessDoll';
import { CookScreen, GestureHint, HintKind, LoopScroller, NeedRow, Plate, TopBasket, useStepHint } from './CookKit';

/**
 * Пицца как «миссия» из шагов (картинки, без текста):
 * рецепт → достать продукты → замесить тесто → соус → сыр → начинка → духовка → нарезать → угостить гостя.
 */

interface Recipe {
  id: string;
  title: string;
  sauce: string;
  toppings: PizzaToppingId[];
  perTopping: number;
}

const RECIPES: Recipe[] = [
  { id: 'margherita', title: 'Маргарита', sauce: 'tomato', toppings: ['tomato', 'basil', 'cheese_chunk'], perTopping: 2 },
  { id: 'pepperoni', title: 'Пепперони', sauce: 'tomato', toppings: ['pepperoni', 'olive'], perTopping: 3 },
  { id: 'veggie', title: 'Овощная', sauce: 'pesto', toppings: ['mushroom', 'pepper', 'broccoli', 'corn'], perTopping: 2 },
  { id: 'hawaii', title: 'Гавайская', sauce: 'cream', toppings: ['ham', 'pineapple'], perTopping: 3 },
  { id: 'mushroom', title: 'Грибная', sauce: 'cream', toppings: ['mushroom', 'cheese_chunk', 'basil'], perTopping: 2 },
  { id: 'sea', title: 'Морская', sauce: 'tomato', toppings: ['shrimp', 'olive', 'basil'], perTopping: 2 },
  { id: 'ham_mush', title: 'Ветчина и грибы', sauce: 'tomato', toppings: ['ham', 'mushroom'], perTopping: 3 },
  { id: 'cheesy', title: 'Четыре сыра', sauce: 'cheese', toppings: ['cheese_chunk'], perTopping: 6 },
  { id: 'green', title: 'Зелёная', sauce: 'pesto', toppings: ['broccoli', 'pepper', 'basil'], perTopping: 2 },
  { id: 'sunny', title: 'Солнышко', sauce: 'cheese', toppings: ['corn', 'pineapple', 'tomato'], perTopping: 2 },
  { id: 'kids', title: 'Детская', sauce: 'tomato', toppings: ['ham', 'corn', 'cheese_chunk'], perTopping: 2 },
  { id: 'spicy', title: 'Пепперони с перчиком', sauce: 'tomato', toppings: ['pepperoni', 'pepper', 'olive'], perTopping: 2 },
];

const STEPS = [
  { id: 'pick', icon: '📖' },
  { id: 'gather', icon: '🧺' },
  { id: 'dough', icon: '🥣' },
  { id: 'sauce', icon: '🍅' },
  { id: 'cheese', icon: '🧀' },
  { id: 'top', icon: '🍄' },
  { id: 'bake', icon: '🔥' },
  { id: 'cut', icon: '🔪' },
  { id: 'serve', icon: '🍽️' },
] as const;
type StepId = (typeof STEPS)[number]['id'];

const BOARD = 'min(82vw, 56vh, 600px, calc(85dvh - 110px))';
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const say = (id: string, on: boolean) => playVoice(id, on);

/** сыр расплавленными пятнами — между ними виден соус (красный, зелёный…) */
const CHEESE_MASK = Array.from({length:22},(_,i)=>{
  const radius = 41*Math.sqrt(i/22);
  return `radial-gradient(circle at ${50+radius*Math.cos(i*2.4)}% ${50+radius*Math.sin(i*2.4)}%, black 11%, transparent 15%)`;
}).join(',');
const cheeseStyle: React.CSSProperties = { WebkitMaskImage: CHEESE_MASK, maskImage: CHEESE_MASK };

interface Placed { uid: string; id: PizzaToppingId; x: number; y: number; r: number; s: number }

const PizzaPreview: React.FC<{ r: Recipe; size: string }> = ({ r, size }) => (
  <div className="relative rounded-full overflow-hidden" style={{ width: size, height: size }}>
    <img src="/assets/items/pizza/dough.webp" alt="" className="absolute inset-0 w-full h-full object-contain" />
    {getPizzaSauceAssetUrl(r.sauce) && <img src={getPizzaSauceAssetUrl(r.sauce)!} alt="" className="absolute inset-[8%] w-[84%] h-[84%] object-contain" />}
    <img src="/assets/items/pizza/cheese_layer.webp" alt="" className="absolute inset-[8%] w-[84%] h-[84%] object-contain" style={cheeseStyle} />
    {r.toppings.flatMap((t, ti) => Array.from({length:r.perTopping},(_,k) => (
      <img key={`${t}${k}`} src={getPizzaToppingAssetUrl(t)} alt="" className="absolute w-[22%]"
        style={{ left: `${50 + 26 * Math.cos((ti + k*r.toppings.length)*2*Math.PI/(r.perTopping*r.toppings.length))}%`, top: `${50 + 26 * Math.sin((ti + k*r.toppings.length)*2*Math.PI/(r.perTopping*r.toppings.length))}%`, transform: 'translate(-50%,-50%)' }} />
    )))}
  </div>
);

export const PizzaMission: React.FC<{ character: CharacterItem; soundEnabled: boolean }> = ({ character,soundEnabled }) => {
  // dev: ?step=bake открывает сразу на шаге
  const [stepIdx, setStepIdx] = useState(() => (import.meta.env.DEV ? Math.max(0, STEPS.findIndex((x) => x.id === new URLSearchParams(location.search).get('step'))) : 0));
  const step: StepId = STEPS[stepIdx].id;
  const [recipe, setRecipe] = useState<Recipe>(()=>RECIPES[Math.floor(Math.random()*RECIPES.length)]);
  const [basket, setBasket] = useState<PizzaToppingId[]>([]);
  const [wrong, setWrong] = useState<string | null>(null);
  const [turns, setTurns] = useState(0);
  const [blobs, setBlobs] = useState<{ x: number; y: number }[]>([]);
  const [sauceDone, setSauceDone] = useState(false);
  const [cheese, setCheese] = useState(0);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [selTop, setSelTop] = useState<PizzaToppingId | null>(null);
  // Пиццу можно перетащить в печь или отправить туда касанием.
  const [ovenState, setOvenState] = useState<'idle' | 'in' | 'baking' | 'ready' | 'open' | 'out'>('idle');
  const peelStart = useRef({x:0,y:0});
  const [pizzaDrag, setPizzaDrag] = useState<{ x: number; y: number } | null>(null);
  const [heating, setHeating] = useState(false);
  const [bakePct, setBakePct] = useState(0);
  const [cuts, setCuts] = useState<number[]>([]);
  const passenger = React.useContext(passengerContext);
  const [count,setCount] = useState(0);
  const [guest,setGuest] = useState(()=>passenger ?? (wishes(character.id).includes('pizza')?6:4 + Math.floor(Math.random()*2)));
  const changeGuest=()=>{
    setGuest(id=>[5,4,3,1,6,2,0][id]);
    setRecipe(r=>RECIPES[(RECIPES.indexOf(r)+5)%RECIPES.length]);
    soundEngine.playGamePop(soundEnabled,5);
  };
  const [counter,setCounter] = useState(step === 'pick');
  const [delivery,setDelivery] = useState(false);
  const [shreds,setShreds] = useState<{x:number;y:number}[]>([]);
  const [cursor,setCursor] = useState<{x:number;y:number}|null>(null);
  const start = (deliver:boolean) => {
    soundEngine.playGameOk(soundEnabled);
    setDelivery(deliver);
    setCounter(false);
    setStepIdx(1);
  };
  const boardRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ a0?: number; sx?: number; sy?: number; down: boolean }>({ down: false });
  const need = recipe.toppings.length * recipe.perTopping;
  const decorating = step==='top' && placed.length>=need;
  const [original,setOriginal]=useState<Placed[]>([]);
  const arrange=(shape:'heart'|'smile'|'flower')=>{
    soundEngine.playStickerChime(soundEnabled);
    setPlaced(original.map((t,i)=>{
      const a=i*2*Math.PI/need;
      if(shape==='heart') return {...t,x:.57*Math.sin(a)**3,y:-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))*.038,s:.9};
      if(shape==='smile'){
        const angle=(i-2)*Math.PI/(need-3);
        return {...t,x:i<2?(i?-.28:.28):.54*Math.cos(angle),y:i<2?-.3:.12+.38*Math.sin(angle),s:.9};
      }
      const theta=a*need/(need-1);
      return {...t,x:i===0?0:.46*Math.sin(theta),y:i===0?0:.46*Math.cos(theta),s:1.04};
    }));
  };

  const [doneFx, setDoneFx] = useState(false);
  const stepBusy = useRef(false);
  const goNext = useCallback(
    (voice?: string) => {
      if (stepBusy.current) return; // повторные нажатия, пока помощник договаривает, не перескакивают шаги
      stepBusy.current = true;
      soundEngine.playGameOk(soundEnabled);
      setDoneFx(true); // большая звезда: шаг выполнен
      if (voice) playVoice(voice,soundEnabled,undefined,"replace");
      window.setTimeout(() => {
        setDoneFx(false);
        stepBusy.current = false;
        setStepIdx((i) => Math.min(i + 1, STEPS.length - 1));
      }, 1000);
    },
    [soundEnabled],
  );

  const restart = () => {
    setCount(c=>c+1); setCounter(true); changeGuest();
    setOriginal([]); setShreds([]); setCursor(null); setPizzaDrag(null);
    stepBusy.current = false; setStepIdx(0); setBasket([]); setTurns(0); setBlobs([]); setSauceDone(false); setCheese(0);
    setPlaced([]); setSelTop(null); setOvenState('idle'); setBakePct(0); setHeating(false); setCuts([]);
  };

  // подсказка-озвучка шага при входе
  useEffect(() => {
    drag.current.down = false;
    const m: Record<string, string> = { pick: 'pm_pick', gather: 'pm_gather', dough: 'pm_dough', sauce: 'pm_sauce', cheese: 'pm_cheese', top: 'pm_top', bake: 'pm_bake', cut: 'pm_cut', serve: 'pm_serve' };
    if (!counter && m[step] && step !== 'serve') say(m[step], soundEnabled);
    setCursor(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step,counter]);

  // ---------- геометрия доски ----------
  const toLocal = (e: {clientX:number;clientY:number}) => {
    const r = boardRef.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = ((e.clientY - r.top) / r.height) * 2 - 1;
    return { x, y, d: Math.hypot(x, y) };
  };

  const [moving, setMoving] = useState<Placed | null>(null);
  const onCrust = ({x,y,d}: ReturnType<typeof toLocal>) => {
    const k = .8 / Math.max(.8,d);
    return {x:x*k, y:y*k};
  };

  const onDown = (e: React.PointerEvent) => {
    const p = toLocal(e);
    drag.current = { down: true, a0: Math.atan2(p.y, p.x), sx: p.x, sy: p.y };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    if (step === 'sauce') spread(p,true);
    if (step === 'cut') setCursor(p);
    if (step === 'cheese' && p.d < 0.95) addCheese(p);
    if (step === 'top') {
      const hit = [...placed].reverse().find(t=>Math.hypot(p.x-t.x,p.y-t.y)<.2*t.s);
      if (hit) setMoving(hit);
      else if (p.d < .95) placeTopping(onCrust(p));
    }
  };

  const spread = (p:{x:number;y:number;d:number},tap=false) => {
    if (sauceDone || stepBusy.current) return;
    const k = .68/Math.max(.68,p.d);
    const point = {x:p.x*k,y:p.y*k};
    const last = blobs.at(-1);
    if(last && !tap && Math.hypot(last.x-point.x,last.y-point.y)<.085) return;
    setBlobs([...blobs,point]);
    if (blobs.length%8===0) soundEngine.playGamePop(soundEnabled,2+blobs.length%3);
    if (blobs.length>=37) {
      setSauceDone(true);
      goNext('pm_ok_sauce');
    }
  };

  const addCheese = (p: { x: number; y: number }) => {
    if (cheese>=14 || stepBusy.current) return;
    const k=.66/Math.max(.66,Math.hypot(p.x,p.y));
    setShreds([...shreds,{x:p.x*k,y:p.y*k}]);
    soundEngine.playGamePop(soundEnabled, 3 + (cheese % 4));
    setCheese(cheese+1);
    if (cheese===13) goNext('pm_ok_cheese');
  };

  const placeTopping = (p: { x: number; y: number }) => {
    const id = selTop ?? recipe.toppings.find((t) => placed.filter((q) => q.id === t).length < recipe.perTopping);
    if (!id) return;
    placeToppingId(id, p);
  };
  const placeToppingId = (id: PizzaToppingId, p: { x: number; y: number }) => {
    if (placed.filter((q) => q.id === id).length >= recipe.perTopping) return;
    soundEngine.playGamePop(soundEnabled, 5);
    const np = [...placed, { uid: `${id}-${Date.now()}`, id, x: p.x, y: p.y, r: rnd(-40, 40), s: rnd(0.9, 1.15) }];
    setPlaced(np);
    const left = recipe.toppings.find((t) => np.filter((q) => q.id === t).length < recipe.perTopping);
    setSelTop(left ?? null);
    if (np.length === need) { setOriginal(np); soundEngine.playStickerChime(soundEnabled); }
  };

  /** Вкусняшку перетащили с тарелки на пиццу */
  const dropTopping = (id: PizzaToppingId, cx: number, cy: number) => {
    placeToppingId(id, onCrust(toLocal({clientX:cx,clientY:cy})));
  };

  // Ведём тарелочку над тестом. При быстром броске достаточно точки отпускания.
  const carry = (clientX:number, clientY:number, released=false) => {
    const p = toLocal({clientX,clientY});
    if (p.d > (released ? 1.18 : .96)) return;
    if (step === 'sauce') spread(p,released);
    if (step === 'cheese') {
      const last = shreds.at(-1);
      const k = .66/Math.max(.66,p.d);
      if (released || !last || Math.hypot(last.x-p.x*k,last.y-p.y*k)>.19) addCheese(p);
    }
  };
  const spreadFromPlate = {
    target:boardRef, onCarry:carry, onDrop:(x:number,y:number)=>carry(x,y,true),
  };

  const onMove = (e: React.PointerEvent) => {
    if (!drag.current.down) return;
    const p = toLocal(e);
    if (step === 'top' && moving) {
      setMoving({...moving,...onCrust(p)});
    } else if (step === 'dough') {
      const a = Math.atan2(p.y, p.x);
      let da = a - (drag.current.a0 ?? a);
      if (da > Math.PI) da -= 2 * Math.PI;
      if (da < -Math.PI) da += 2 * Math.PI;
      drag.current.a0 = a;
      if (p.d > 0.15 && p.d < 1.1) {
        setTurns((t) => {
          const n = t + Math.abs(da) / (2 * Math.PI);
          if (t < 3 && n >= 3) window.setTimeout(() => goNext('pm_ok_dough'), 250);
          return Math.min(n, 3);
        });
      }
    } else if (step === 'sauce' && p.d < 1) {
      spread(p);
    } else if (step === 'cut') {
      setCursor(p);
    } else if (step === 'cheese' && p.d < 0.95) {
      const dx = p.x - (drag.current.sx ?? 0), dy = p.y - (drag.current.sy ?? 0);
      if (Math.hypot(dx, dy) > 0.22) { drag.current.sx = p.x; drag.current.sy = p.y; addCheese(p); }
    }
  };

  const onUp = (e: React.PointerEvent) => {
    if (step === 'top' && moving) {
      const p=toLocal(e);
      if (Math.hypot(p.x-drag.current.sx!,p.y-drag.current.sy!)>.04) {
        const updated=placed.map(t=>t.uid===moving.uid?{...t,...onCrust(p)}:t);
        setPlaced(updated);
        if (decorating) setOriginal(updated);
        soundEngine.playGamePop(soundEnabled,4);
      } else if (!decorating) placeTopping(onCrust(p));
      setMoving(null);
    }
    if (step === 'cut' && drag.current.down && cuts.length<3) {
      setCursor(null);
      const p = toLocal(e);
      const s = { x: drag.current.sx ?? 0, y: drag.current.sy ?? 0 };
      const len = Math.hypot(p.x - s.x, p.y - s.y);
      // расстояние от центра до прямой свайпа
      const dist = Math.abs(s.x * p.y - s.y * p.x) / Math.max(len, 0.001);
      if (len > 0.9 && dist < 0.4) {
        const ang = cuts.length ? cuts[0]+cuts.length*Math.PI/3 : Math.atan2(p.y - s.y, p.x - s.x);
        soundEngine.playEraseSwoosh?.(soundEnabled);
        setCuts((c) => {
          const nc = [...c, ang];
          if (nc.length >= 3) window.setTimeout(() => goNext(), 500);
          return nc.slice(0, 3);
        });
      }
    }
    drag.current.down = false;
  };

  // ---------- духовка ----------
  const putIn = () => {
    if (ovenState !== 'idle') return;
    setOvenState('in');
    soundEngine.playGamePop(soundEnabled, 3);
  };
  // держишь огонь — печётся; отпустил — пауза
  useEffect(() => {
    if (!heating || (ovenState !== 'in' && ovenState !== 'baking')) return;
    if (ovenState === 'in') setOvenState('baking');
    let raf = 0, last = performance.now(), tick = 0;
    const f = (now: number) => {
      const dt = (now - last) / 1000; last = now;
      tick += dt;
      if (tick > 0.35) { tick = 0; soundEngine.playGamePop(soundEnabled, 1); }
      setBakePct((p) => {
        const n = Math.min(1, p + dt / 3.6);
        if (p < 1 && n >= 1) {
          setHeating(false);
          setOvenState('ready');
          soundEngine.playGameReward(soundEnabled);
          say('pm_bake_ready', soundEnabled);
        }
        return n;
      });
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    const up = () => setHeating(false);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, [heating, ovenState, soundEnabled]);
  const openDoor = () => {
    if (ovenState !== 'ready') return;
    setOvenState('open');
    soundEngine.playGameFlip(soundEnabled);
    window.setTimeout(() => { setOvenState('out'); soundEngine.playGameOk(soundEnabled); }, 900);
    window.setTimeout(() => goNext(), 2000);
  };
  // перетаскивание пиццы с лопатки в духовку
  const pizzaDown = (e: React.PointerEvent) => {
    if (ovenState !== 'idle') return;
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
    peelStart.current = {x:e.clientX,y:e.clientY};
    setPizzaDrag({ x: e.clientX, y: e.clientY });
  };
  const pizzaMove = (e: React.PointerEvent) => { if (pizzaDrag) setPizzaDrag({ x: e.clientX, y: e.clientY }); };
  const pizzaUp = (e: React.PointerEvent) => {
    if (!pizzaDrag) return;
    setPizzaDrag(null);
    const r = ovenRef.current?.getBoundingClientRect();
    if (r && (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom || Math.hypot(e.clientX-peelStart.current.x,e.clientY-peelStart.current.y)<16)) putIn();
  };

  // ---------- сбор продуктов ----------
  const needSet = new Set<PizzaToppingId>(recipe.toppings);
  const pickIngredient = (id: PizzaToppingId) => {
    if (basket.includes(id)) return;
    if (needSet.has(id)) {
      soundEngine.playGameOk(soundEnabled);
      setBasket((b) => (b.includes(id) ? b : [...b, id]));
    } else {
      soundEngine.playGameFail(soundEnabled);
      setWrong(id);
      window.setTimeout(() => setWrong(null), 700);
      say('pm_wrong', soundEnabled);
    }
  };

  useEffect(() => {
    if (step === 'gather' && recipe.toppings.every((t) => basket.includes(t))) {
      const t = window.setTimeout(() => goNext('pm_ok_gather'), 600);
      return () => window.clearTimeout(t);
    }
  }, [basket, step, recipe, goNext]);

  // ---------- рисунки ----------
  const sauceUrl = getPizzaSauceAssetUrl(recipe.sauce);
  const baked = step === 'cut' || step === 'serve' || ovenState === 'ready' || ovenState === 'open' || ovenState === 'out';
  const showDough = stepIdx >= 3 || turns >= 3;
  const doughScale = showDough ? 1 : 0.55 + Math.min(turns, 3) / 3 * 0.45;
  const showSauce = sauceDone || stepIdx > 3;
  const showCheese = stepIdx > 4 || cheese===14 ? 1 : 0;
  const pizzaBoard = (interactive: boolean, size: string = BOARD) => (
    <div
      ref={interactive ? boardRef : undefined} data-board={step}
      onPointerDown={interactive ? onDown : undefined}
      onPointerMove={interactive ? onMove : undefined}
      onPointerUp={interactive ? onUp : undefined}
      onPointerCancel={interactive ? ()=>{drag.current.down=false;setCursor(null);setMoving(null)} : undefined}
      className="relative rounded-full select-none"
      style={{ width: size, height: size, touchAction: 'none', filter:'drop-shadow(0 .55vmin .4vmin #702d1c66)' }}
    >
      {step === 'dough' || showDough ? (
        <Dough3D progress={step==='dough'?turns/3:1} heat={baked ? 1 : bakePct} knead={step==='dough'}>
          <img src="/assets/items/pizza/dough.webp" alt="" draggable={false}
            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            style={{ transform: `scale(${doughScale}) rotate(${turns * 120}deg)`, transition: 'transform .2s' }} />
        </Dough3D>
      ) : null}
      {step === 'sauce' && !sauceDone && sauceUrl && blobs.map((b, i) => (
        <span key={i} className="absolute rounded-full pointer-events-none"
          style={{ left: `${(b.x + 1) * 50}%`, top: `${(b.y + 1) * 50}%`, width: '18%', height: '18%', transform: 'translate(-50%,-50%)',
            backgroundImage: `url(${sauceUrl})`, backgroundSize: '520%', boxShadow:'inset 0 .45vmin .7vmin #ffffff57', backgroundPosition: 'center' }} />
      ))}
      {showSauce && sauceUrl && <img src={sauceUrl} alt="" draggable={false} className="absolute inset-[10%] w-[80%] h-[80%] object-contain pointer-events-none animate-[fadeIn_0.5s]" />}
      {showCheese > 0 && <img src="/assets/items/pizza/cheese_layer.webp" alt="" draggable={false} className="absolute inset-[10%] w-[80%] h-[80%] object-contain pointer-events-none" style={{ ...cheeseStyle, opacity: showCheese }} />}
      {step==='cheese' && shreds.flatMap((p,i)=>Array.from({length:10},(_,k)=>
        <span key={i*10+k} className="absolute rounded-full pointer-events-none" style={{
          left:(47+p.x*50+Math.cos(k*5+i)*k)+'%', top:(49+p.y*50+Math.sin(k*5+i)*k)+'%',
          width:'6%', height:'1.6%',background:'linear-gradient(#fffcdc,#ffce53)',boxShadow:'0 2px 3px #8f3d2099',
          transform:`rotate(${i*31+k*67}deg)`,animation:'pz-drop .25s both'
        }}/>))}
      {placed.map(item => {
        const held = item.uid===moving?.uid;
        const t = held ? moving! : item;
        return (
        <img key={t.uid} src={getPizzaToppingAssetUrl(t.id)} alt="" draggable={false}
          className="absolute pointer-events-none"
          style={{ left: `${(t.x + 1) * 50}%`, top: `${(t.y + 1) * 50}%`, width: held?'24%':'21%', zIndex:held?2:undefined, transition:held?'none':'top .45s, left .45s, transform .45s', filter:'drop-shadow(0 .5vmin .35vmin #66271788)',animation:step==='top'?'pz-drop .25s both':undefined,transform: `translate(-50%,-50%) rotate(${t.r}deg) scale(${t.s})` }} />
      )})}
      {step==='cut' && cursor && <span className="absolute text-[7vmin] z-10 pointer-events-none" style={{left:(50+cursor.x*50)+'%',top:(50+cursor.y*50)+'%',transform:'translate(-30%,-70%)'}}>🔪</span>}
      {step==='cut' && cuts.length<3 && <span className="absolute left-1/2 top-1/2 w-full border-t-4 border-dashed border-white/80 pointer-events-none" style={{transform:`translate(-50%,-50%) rotate(${(cuts[0]??0)+cuts.length*Math.PI/3}rad)`}}/>}
      {cuts.map((a, i) => (
        <span key={i} className="absolute left-1/2 top-1/2 h-[.85%] bg-amber-950/85 shadow origin-center pointer-events-none"
          style={{ width: '100%', transform: `translate(-50%,-50%) rotate(${a}rad)` }} />
      ))}
    </div>
  );

  // ---------- интерфейс: каждый шаг на весь экран ----------
  const basketRef = useRef<HTMLDivElement>(null);
  const ovenRef = useRef<HTMLDivElement>(null);
  const peelRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLButtonElement>(null);
  const doorRef = useRef<HTMLButtonElement>(null);
  const plateEls = useRef<Record<string, HTMLButtonElement | null>>({});
  const hintFromRef = useRef<HTMLButtonElement | null>(null);
  const showGesture = useStepHint(step, 2600, 7000, step !== 'serve' && step !== 'pick' && !decorating && !doneFx && !(step === 'bake' && (heating || ovenState === 'open' || ovenState === 'out')));

  const nextGather = recipe.toppings.find((t) => !basket.includes(t));
  // на полке все 12 продуктов в бесконечной ленте
  const gatherShelf = useMemo(() => {
    const shelf = [...PIZZA_TOPPINGS].sort(() => Math.random() - 0.5);
    // Keep at least one requested ingredient within reach on the first screen.
    const first = shelf.findIndex(t => t.id === recipe.toppings[0]);
    if (first > 2) [shelf[1], shelf[first]] = [shelf[first], shelf[1]];
    return shelf;
  }, [recipe]);
  const nextTop = recipe.toppings.find((t) => placed.filter((q) => q.id === t).length < recipe.perTopping);
  const hintFromId = step === 'gather' ? nextGather : step === 'top' ? (selTop ?? nextTop) : undefined;
  hintFromRef.current = hintFromId ? plateEls.current[hintFromId] ?? null : null;

  let hintKind: HintKind = 'tap';
  let hintTarget: React.RefObject<Element | null> = boardRef;
  let hintItem: string | undefined;
  if (step === 'gather') { hintKind = 'drag'; hintTarget = basketRef; hintItem = nextGather && getPizzaToppingAssetUrl(nextGather); }
  else if (step === 'dough') hintKind = 'circle';
  else if (step === 'sauce') hintKind = 'rub';
  else if (step === 'cheese') hintKind = 'rub';
  else if (step === 'top') { hintKind = 'drag'; hintItem = hintFromId && getPizzaToppingAssetUrl(hintFromId); }
  else if (step === 'bake') {
    if (ovenState === 'idle') { hintKind = 'drag'; hintTarget = ovenRef; hintFromRef.current = peelRef.current as unknown as HTMLButtonElement; }
    else if (ovenState === 'in' || ovenState === 'baking') { hintKind = 'hold'; hintTarget = knobRef; }
    else { hintKind = 'tap'; hintTarget = doorRef; }
  }
  else if (step === 'cut') hintKind = 'swipe';

  const toppingName = (id: PizzaToppingId) => PIZZA_TOPPINGS.find((p) => p.id === id)?.name ?? '';

  const tray =
    step === 'gather' ? <LoopScroller>{gatherShelf.map((t) => (
      <Plate key={t.id} src={getPizzaToppingAssetUrl(t.id)} label={t.name}
        plateRef={(el) => { plateEls.current[t.id] = el; }}
        onPick={() => pickIngredient(t.id)} target={basketRef} onDrop={() => pickIngredient(t.id)}
        dim={basket.includes(t.id)} wrong={wrong === t.id} />
    ))}</LoopScroller>
    : step === 'sauce' && sauceUrl ? <Plate src={sauceUrl} label="Соус" {...spreadFromPlate} />
    : step === 'cheese' ? <Plate src="/assets/items/pizza/cheese_layer.webp" label="Сыр" {...spreadFromPlate} />
    : decorating ? <div className="pz-art">
        <button aria-label="Как я разложила" onClick={()=>setPlaced(original)}><Undo2/></button>
        <button aria-label="Сердечко" onClick={()=>arrange('heart')}><Heart fill="#ff5177"/></button>
        <button aria-label="Улыбка" onClick={()=>arrange('smile')}><Smile fill="#ffce41"/></button>
        <button aria-label="Цветочек" onClick={()=>arrange('flower')}><Flower2 fill="#cdb6ff"/></button>
        <button aria-label="К печке" onClick={()=>goNext('pm_ok_top')}><Flame fill="#ffad2e" color="white"/></button>
      </div>
    : step === 'top' ? recipe.toppings.map((t) => {
        const left = recipe.perTopping - placed.filter((q) => q.id === t).length;
        return (
          <Plate key={t} src={getPizzaToppingAssetUrl(t)} label={toppingName(t)}
            plateRef={(el) => { plateEls.current[t] = el; }}
            onPick={() => {if(left>0)setSelTop(t)}} target={boardRef} onDrop={(x, y) => dropTopping(t, x, y)}
            selected={(selTop ?? nextTop) === t && left > 0} dim={left <= 0} badge={Math.max(left, 0)} />
        );
      })
    : undefined;

  if(counter) return <Counter guest={guest===6?character:guest} count={count} soundEnabled={soundEnabled}
    dish={<PizzaPreview r={recipe} size="min(31vmin, 300px)"/>}
    ingredients={recipe.toppings.map(t=>getPizzaToppingAssetUrl(t))}
    start={start} change={changeGuest} book={()=>{soundEngine.playGameFlip(soundEnabled);setCounter(false)}}/>;
  if(step==='serve') return <FinishOrder guest={guest===6?character:guest} count={count} soundEnabled={soundEnabled}
    dish={pizzaBoard(false,'min(53vw, 39vh, 400px)')} cut={cuts[0]??0} delivery={delivery} next={restart}/>;
  return (
    <CookScreen bakery stepKey={step} stepIdx={stepIdx} total={STEPS.length} done={doneFx} trayLoop={step === 'gather'}
      recipe={step !== 'pick' ? <PizzaPreview r={recipe} size="92%" /> : undefined}
      tray={tray}>
      {step === 'pick' && (
        <div className={`grid ${window.innerHeight > window.innerWidth * 1.2 ? 'grid-cols-3' : 'grid-cols-6 pr-[min(15vmin,140px)]'} gap-[2vmin] px-2`}>
          {RECIPES.map((r) => (
            <button key={r.id} type="button" aria-label={r.title}
              onClick={() => { if (doneFx) return; setRecipe(r); soundEngine.playGameOk(soundEnabled); setCounter(true); }}
              className="rounded-full bg-white/90 shadow-xl p-[1.5vmin] active:scale-95 transition-transform">
              <PizzaPreview r={r} size={window.innerHeight > window.innerWidth * 1.2 ? 'min(25vw, 14vh)' : 'min(15vmin, 150px)'} />
            </button>
          ))}
        </div>
      )}

      {step === 'gather' && (
        <div className="flex flex-col [@media(min-aspect-ratio:5/4)]:flex-row items-center gap-[3vmin]">
        <NeedRow items={recipe.toppings.map((t) => ({ key: t, src: getPizzaToppingAssetUrl(t), done: basket.includes(t) }))} />
        <TopBasket boxRef={basketRef} size="min(86vw, 72vmin, 560px, calc(100dvh - 142px))" items={basket.map((b) => getPizzaToppingAssetUrl(b))} />
        </div>
      )}

      {(step === 'dough' || step === 'sauce' || step === 'cheese' || step === 'top' || step === 'cut') && (
        <div className="flex flex-col [@media(min-aspect-ratio:5/4)]:flex-row items-center gap-[3vmin]">
        {step === 'top' && <NeedRow items={recipe.toppings.map((t) => ({ key: t, src: getPizzaToppingAssetUrl(t), done: placed.filter((q) => q.id === t).length >= recipe.perTopping }))} />}
        <div className="rounded-full bg-[#C7A27C] shadow-[0_14px_0_#A07C58,0_24px_40px_rgba(0,0,0,0.25)] flex items-center justify-center"
          style={{ background: 'radial-gradient(circle,transparent 62%,#7d3b1a66 63%,#ffda96 64%,transparent 65%),repeating-linear-gradient(86deg,#eeb271,#ffcf91 9%,#e1a15e 9.5%,#f3bb77 10%)', width: `calc(${BOARD} * 1.1)`, height: `calc(${BOARD} * 1.1)` }}>
          {pizzaBoard(true)}
        </div>
        </div>
      )}

      {step === 'bake' && (() => {
        const portraitOven = window.innerHeight > window.innerWidth * 1.2;
        const inside = ovenState !== 'idle';
        const OV = portraitOven ? 'min(91vw, 48vh, 560px)' : inside ? 'min(83vmin, 760px)' : 'min(55vw, 71vh, 660px)';
        const glow = heating ? 1 : ovenState === 'baking' ? 0.45 : ovenState === 'ready' ? 0.6 : 0;
        return (
          <div className={`flex ${portraitOven ? 'flex-col' : 'flex-row'} items-center gap-[4vmin]`}>
            {/* духовка */}
            <div ref={ovenRef} className="relative shrink-0" style={{width:OV,aspectRatio:'1.4',transition:'width .5s'}}>
              <img src="/assets/items/pizza/oven.webp" alt="" className="w-full drop-shadow-xl pointer-events-none"/>
              <div className="absolute inset-[18%] rounded-full pointer-events-none" style={{background:'radial-gradient(#ffbd33,transparent 71%)',opacity:glow*.7}}/>
              {inside && <>
                <div className="absolute w-[54%] left-[23%] aspect-square top-[23%]" style={{
                  transform:ovenState==='open'||ovenState==='out'?'translateY(31%) scale(1.1) rotateX(20deg)':'rotateX(58deg)',
                  transition:'transform .8s',filter:'drop-shadow(0 1vmin 0 #9c4a1b)'}}>
                  {pizzaBoard(false,'100%')}
                </div>
                {heating && [0,1,2].map(k=><img key={k} src="/assets/items/soup2/steam.webp" alt="" className="absolute w-[24%] pointer-events-none" style={{left:(22+k*16)+'%',top:'34%',animation:`steam-rise 1.6s ease-out ${k*.38}s infinite`,opacity:0}}/>)}
                {(ovenState==='in'||ovenState==='baking') && <button ref={knobRef} aria-label="Огонь"
                  onPointerDown={e=>{e.preventDefault();setHeating(true)}}
                  className="absolute left-1/2 -translate-x-1/2 top-[84%] w-[23%] aspect-square rounded-full touch-none border-4 border-white shadow-xl"
                  style={{background:`conic-gradient(#84ee5b ${bakePct*360}deg,#ffc04e 0)`,fontSize:`calc(${OV} * .11)`}}>
                  <span className="absolute inset-[9%] rounded-full bg-red-500 grid place-items-center">🔥</span>
                </button>}
                {ovenState==='ready' && <button ref={doorRef} aria-label="Достать пиццу" className="absolute inset-[16%]" onClick={openDoor}>
                  <span className="absolute left-1/2 -translate-x-1/2 -top-[5%] animate-bounce text-[10vmin]">🔔</span>
                </button>}
              </>}
            </div>
            {/* пицца на лопатке — тащи в духовку */}
            {!inside && (
              <div ref={peelRef} className="relative shrink-0" style={{ width: `calc(${OV} * 0.62)` }}>
                <div className="absolute left-1/2 -translate-x-1/2 top-[92%] w-[16%] h-[40%] rounded-b-xl bg-[#B7793F]" />
                <div aria-label="В печь" onPointerDown={pizzaDown} onPointerMove={pizzaMove} onPointerUp={pizzaUp} onPointerCancel={() => setPizzaDrag(null)}
                  className="relative rounded-full p-[6%] cursor-grab touch-none" style={{ aspectRatio: '1', background: '#D6A56A', boxShadow: '0 10px 18px rgba(0,0,0,.25)', opacity: pizzaDrag ? 0.4 : 1 }}>
                  <div className="w-full h-full pointer-events-none">{pizzaBoard(false, '100%')}</div>
                </div>
              </div>
            )}
            {pizzaDrag && createPortal(
              <div className="fixed z-[60] pointer-events-none" style={{ left: pizzaDrag.x, top: pizzaDrag.y, width: `calc(${OV} * 0.5)`, transform: 'translate(-50%,-50%) scale(1.05)', filter: 'drop-shadow(0 12px 14px rgba(0,0,0,.35))' }}>
                <div style={{ aspectRatio: '1' }}>{pizzaBoard(false, '100%')}</div>
              </div>,
              document.body,
            )}
          </div>
        );
      })()}

      <GestureHint show={showGesture} kind={hintKind} target={hintTarget} from={hintKind === 'drag' ? hintFromRef : undefined} itemSrc={hintItem} />
    </CookScreen>
  );
};
