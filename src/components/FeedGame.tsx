import React, { useEffect, useRef, useState } from 'react';
import { Check, Dices, RotateCw, Users, X } from 'lucide-react';
import confetti from 'canvas-confetti';
import { CHARACTERS, type CharacterItem } from '../data/characters';
import {
  CHARACTER_FAVORITES, getCharacterEatAnimationUrl, MINI_FOOD_ITEMS, MINI_FOOD_POOL,
  type MiniGameAssetItem as Food, recordGameMistake, recordRoundComplete,
} from '../data/miniGamesData';
import { emotionUrl, hasEmotion } from '../data/emotionAssets';
import { hasReactionAnim, reactionAnimUrl } from '../data/reactionAssets';
import { useGift } from '../home/collection';
import { soundEngine as sound } from '../utils/soundEngine';
import { sayName } from '../utils/nameVoice';
import { playVoice, sayRandom } from '../utils/voice';
import { GestureHint, sparkleBurst, useStepHint } from './CookKit';
import './FeedGame.css';

type Guests = [CharacterItem, CharacterItem];
type Course = { wishes: Food[]; plates: Food[] };
type Point = { x: number; y: number };
type Grip = Point & { pointer: number; moved: boolean };
const heart = '/assets/design/ui/heart.webp';
const cookies: Food[] = [
  ['heart','Сердечко'], ['star','Звёздочка'], ['bear','Мишка'], ['zuba','Зуба'], ['slonya','Слоня'],
  ['hihi','Хи-Хи'], ['piu','Пиу'], ['vau','Вау'], ['oi','Ой'], ['bulkis','Булькис'],
].map(([id,name]) => ({id, label:'Печенье «'+name+'»', src:`/assets/items/play/cookie_${id}.webp`}));

function shuffled<T>(pool: T[]) {
  const copy = [...pool];
  for (let i=copy.length-1; i>0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [copy[i],copy[j]] = [copy[j],copy[i]];
  }
  return copy;
}

// A tap must always have a single destination, even for friends with identical tastes.
function makeMenu(guests: Guests): Course[] {
  const ordered = new Set<string>();
  const courses = [0,1].map(() =>
    guests.map(guest => {
      const favorites = (CHARACTER_FAVORITES[guest.id] ?? []).map(id => MINI_FOOD_ITEMS[id]).filter(Boolean);
      const fresh = (item: Food) => !ordered.has(item.id);
      const item = shuffled(favorites.filter(fresh))[0] ?? shuffled(MINI_FOOD_POOL.filter(fresh))[0];
      ordered.add(item.id);
      return item;
    })
  );
  const extras = shuffled(MINI_FOOD_POOL.filter(item => !ordered.has(item.id)));
  const dessert = shuffled(cookies).slice(0,4);
  return [
    ...courses.map(wishes => ({ wishes, plates: shuffled([...wishes,...extras.splice(0,2)]) })),
    { wishes: dessert.slice(0,2), plates: shuffled(dessert) },
  ];
}

const center = (el: Element) => {
  const b = el.getBoundingClientRect();
  return {x:b.left+b.width/2, y:b.top+b.height/2};
};
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Guest({hero, served, party, eager, retry}: {
  hero: CharacterItem; served: boolean; party: boolean; eager: boolean; retry: boolean;
}) {
  const [biting, setBiting] = useState(false);
  useEffect(() => {
    if (!served) return;
    setBiting(true);
    const timer = window.setTimeout(() => setBiting(false), 960);
    return () => clearTimeout(timer);
  }, [served]);
  const mood = served ? 'joy' : retry ? 'surprised' : eager ? 'curious' : '';
  let src = hasEmotion(hero.id, mood) ? emotionUrl(hero.id, mood) : hero.imageSrc;
  if (biting && !reduced()) src = getCharacterEatAnimationUrl(hero.id);
  if (party && !reduced() && hasReactionAnim(hero.id,'dance')) src = reactionAnimUrl(hero.id,'dance');
  return <span className="snack-portrait">
    <img alt={hero.name} src={src} draggable={false}/>
  </span>;
}

function Invitations({guests, audio, close, invite}: {
  guests: Guests; audio: boolean; close: () => void; invite: (pair: Guests) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pair,setPair] = useState(guests);
  const [seat,setSeat] = useState(1);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  function choose(hero: CharacterItem) {
    const other = pair[1-seat];
    if (hero.id===other.id) setPair([pair[1],pair[0]]);
    else setPair(seat===0 ? [hero,other] : [other,hero]);
    setSeat(1-seat);
    sound.playGamePop(audio,2);
    playVoice('hero_'+hero.id,audio,undefined,'replace');
  }
  function shuffleGuests() {
    const [a,b] = shuffled(CHARACTERS.filter(c => !pair.includes(c)));
    setPair([a,b]);
    sound.playGameFlip(audio);
  }

  return <dialog ref={dialog} className="snack-invite" aria-label="Кого угостить" onCancel={close}>
    <div className="snack-choices">
      <button aria-label="Закрыть" onClick={close}><X/></button>
      {pair.map((hero,i) => <button key={i} aria-label={'Место '+(i+1)+' — '+hero.name}
        aria-pressed={i===seat} onClick={()=>setSeat(i)}>
        <img alt="" src={hero.imageSrc} draggable={false}/>
      </button>)}
      <button aria-label="Случайные гости" onClick={shuffleGuests}><Dices/></button>
      <button aria-label="Пригласить за стол" onClick={()=>invite(pair)}><Check/></button>
    </div>
    <div className="snack-gallery">
      {CHARACTERS.map(hero => <button key={hero.id} aria-label={hero.name} onClick={()=>choose(hero)}
        data-seat={pair.indexOf(hero)}>
        <img alt="" src={hero.imageSrc} draggable={false}/>
      </button>)}
    </div>
  </dialog>;
}

export function FeedGame({initialCharacter, soundEnabled}: {
  initialCharacter: CharacterItem; soundEnabled: boolean;
}) {
  const [guests, setGuests] = useState<Guests>(() =>
    [initialCharacter, shuffled(CHARACTERS.filter(c => c.id!==initialCharacter.id))[0]]);
  const [visit, setVisit] = useState(0);
  function restart(pair: Guests = guests) {
    setGuests(pair);
    sound.playGameFlip(soundEnabled);
    setVisit(n => n+1);
  }
  return <SnackTable key={visit} guests={guests} audio={soundEnabled} restart={restart}/>;
}

function SnackTable({guests, audio, restart}: {
  guests: Guests; audio: boolean; restart: (pair?: Guests) => void;
}) {
  const [menu] = useState(() => makeMenu(guests));
  const [course, setCourse] = useState(0);
  const [served, setServed] = useState<string[]>([]);
  const [party, setParty] = useState(false);
  const [inviting,setInviting] = useState(false);
  const [guide, setGuide] = useState<number|null>(null);
  const [wrong, setWrong] = useState('');
  const [drag, setDrag] = useState<(Point & {item: Food; over: number})|null>(null);
  const grip = useRef<Grip|null>(null);
  const clean = useRef(true);
  const seats = useRef<(HTMLButtonElement|null)[]>([]);
  const hintFrom = useRef<HTMLButtonElement>(null);
  const hintTo = useRef<HTMLSpanElement>(null);
  const hintTimer = useRef<number>(0);
  const {wishes,plates} = menu[course];
  const both = served.length===2;
  const last = course===menu.length-1;
  const finished = last && both;
  const score = course*2+served.length;
  const hintSeat = guide ?? wishes.findIndex(item => !served.includes(item.id));
  const suggestion = wishes[hintSeat];
  const idle = useStepHint(String(score), 3800, 6200, !inviting && !both && !drag && guide===null);
  const showGuide = !inviting && !both && !drag && (guide!==null || idle);
  useGift(finished);

  useEffect(() => () => clearTimeout(hintTimer.current), []);
  useEffect(() => {
    if (!both || party || inviting) return;
    const timer = window.setTimeout(() => {
      if (last) {
        setParty(true);
        sound.playGameReward(audio);
        sayRandom('win',6,audio);
        if (!reduced()) void confetti({particleCount:72,spread:95,origin:{y:.63},disableForReducedMotion:true});
      } else {
        sound.playGameFlip(audio);
        setServed([]);
        setCourse(n => n+1);
      }
    }, 1330);
    return () => clearTimeout(timer);
  }, [both,last,audio,party,inviting]);

  function clearHint() {
    clearTimeout(hintTimer.current);
    setGuide(null);
    setWrong('');
  }
  function showOrder(i: number, miss = '') {
    clearHint();
    setGuide(i);
    setWrong(miss);
    if (audio) sayName(last ? 'Печенье' : wishes[i].label);
    hintTimer.current = window.setTimeout(clearHint, 2450);
  }
  function seatAt(x: number, y: number) {
    return seats.current.findIndex((el,i) => {
      if (!el || served.includes(wishes[i].id)) return false;
      const b = el.getBoundingClientRect();
      return x>=b.left-10 && x<=b.right+10 && y>=b.top-8 && y<=b.bottom+22;
    });
  }
  function offer(item: Food, plate: HTMLButtonElement, drop?: Point) {
    if (both || served.includes(item.id)) return;
    const owner = wishes.findIndex(w => w.id===item.id);
    const target = drop ? seatAt(drop.x,drop.y) : owner;
    if (drop && target<0) return;
    if (owner<0 || owner!==target) {
      clean.current = false;
      recordGameMistake('feed');
      sound.playGamePop(audio,0);
      showOrder(owner>=0 ? owner : target>=0 ? target : wishes.findIndex(w => !served.includes(w.id)),item.id);
      return;
    }
    clearHint();
    const to = center(seats.current[owner]!.querySelector('.snack-portrait')!);
    const from = drop ?? center(plate);
    if (!reduced()) {
      const bite = document.createElement('img');
      bite.src = item.src;
      bite.alt = '';
      bite.className = 'snack-carry';
      bite.style.left = from.x+'px';
      bite.style.top = from.y+'px';
      document.body.appendChild(bite);
      const flight = bite.animate([
        {transform:'translate(-50%,-50%)'},
        {transform:`translate(-50%,-50%) translate(${to.x-from.x}px,${to.y-from.y+15}px) scale(.16)`}
      ], {duration:drop ? 190 : 350,easing:'ease-in',fill:'forwards'});
      flight.onfinish = flight.oncancel = () => bite.remove();
      sparkleBurst(to.x,to.y,10);
    }
    sound.playGameChomp(audio);
    sound.playGameOk(audio,score);
    if (last && served.length===1) recordRoundComplete('feed',clean.current);
    setServed(prev => [...prev,item.id]);
  }
  function cancel(e: React.PointerEvent) {
    if (e.pointerId!==grip.current?.pointer) return;
    grip.current=null;
    setDrag(null);
  }
  const bindings = (item: Food) => ({
    onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
      if (!e.isPrimary || e.button!==0 || grip.current) return;
      clearHint();
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      grip.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
      sound.playGamePop(audio,1);
      if (audio) sayName(last ? 'Печенье' : item.label);
    },
    onPointerMove(e: React.PointerEvent) {
      const g = grip.current;
      if (!g || g.pointer!==e.pointerId) return;
      const x=e.clientX, y=e.clientY;
      if (!g.moved && Math.hypot(x-g.x,y-g.y)<10) return;
      g.moved=true;
      const over=seatAt(x,y);
      if (over>=0 && over!==drag?.over) sound.playGameAnticipate(audio);
      setDrag({item,x,y,over});
    },
    onPointerUp(e: React.PointerEvent<HTMLButtonElement>) {
      const g=grip.current;
      if (!g || g.pointer!==e.pointerId) return;
      const x=e.clientX,y=e.clientY;
      cancel(e);
      offer(item,e.currentTarget,g.moved || Math.hypot(x-g.x,y-g.y)>=12 ? {x,y} : undefined);
    },
    onPointerCancel:cancel, onLostPointerCapture:cancel,
    onClick(e: React.MouseEvent<HTMLButtonElement>) {
      if (!e.detail && !grip.current) offer(item,e.currentTarget);
    },
  });

  return <section className="snack-table" data-course={course} data-party={party} aria-label="Покорми друзей">
    <div className="snack-scenery" aria-hidden/>
    <div className="snack-tools">
      <div className="snack-score" role="progressbar" aria-label="Сердечки" aria-valuenow={score} aria-valuemin={0} aria-valuemax={menu.length*2}>
        {menu.map((_,i) => <span key={i}>
          {[0,1].map(j => <img key={j} alt="" draggable={false} src={heart} data-full={i*2+j<score}/>)}
        </span>)}
      </div>
      <button aria-label="Выбрать гостей" onClick={()=>setInviting(true)}><Users/></button>
      <button aria-label="Начать заново" onClick={()=>restart()}><RotateCw/></button>
    </div>

    <div className="snack-friends">
      {guests.map((hero,i) => {
        const item = wishes[i];
        const full = served.includes(item.id);
        const over = drag?.over===i;
        return <button key={hero.id} ref={el=>{seats.current[i]=el}}
          className="snack-seat" data-served={full} data-over={over}
          data-prompt={showGuide && hintSeat===i} disabled={full}
          aria-label={hero.name+' — '+(full?'Спасибо!':item.label)}
          onClick={()=>{sound.playGamePop(audio,3);showOrder(i)}}>
          <span className="snack-wish" key={course}>
            <img className="snack-cloud" alt="" src="/assets/design/ui/thought_bubble.webp" draggable={false}/>
            <img className="snack-order" key={full?'heart':item.id} alt={full?'':item.label} src={full?heart:item.src} draggable={false}/>
          </span>
          <span ref={i===hintSeat ? hintTo : undefined} className="snack-frame">
            <Guest key={course} hero={hero} served={full} party={party} eager={over} retry={!!wrong && hintSeat===i}/>
          </span>
        </button>;
      })}
    </div>

    <div className="snack-counter">
      {party ? <div className="snack-party">
        <button aria-label="Играть ещё раз" onClick={()=>restart()}><RotateCw/></button>
        <button className="snack-cake" aria-label="Салют" onClick={e=>{
          const p=center(e.currentTarget);
          sound.playStickerChime(audio);
          if (!reduced()) void confetti({particleCount:38,spread:80,origin:{x:p.x/innerWidth,y:p.y/innerHeight},disableForReducedMotion:true});
        }}><img alt="" src="/assets/nest/cake.webp" draggable={false}/></button>
        <button aria-label="Другие гости" onClick={()=>setInviting(true)}><Users/></button>
      </div> : <div className="snack-plates" key={course}>
        {plates.map(item => {
          const used = served.includes(item.id);
          return <button key={item.id} aria-label={item.label} className="snack-plate"
            ref={item===suggestion ? hintFrom : undefined} disabled={both || used}
            data-picked={drag?.item===item} data-retry={item.id===wrong} data-hint={showGuide && item===suggestion}
            {...bindings(item)}>
            {used ? <Check/> : <img alt="" draggable={false} src={item.src}/>}
          </button>;
        })}
      </div>}
    </div>
    {drag && <img className="snack-carry" alt="" src={drag.item.src} style={{left:drag.x,top:drag.y}}/>}
    <GestureHint show={showGuide && !reduced()} target={hintTo} from={hintFrom} kind="drag" noRing/>
    {inviting && <Invitations guests={guests} audio={audio} close={()=>setInviting(false)} invite={restart}/>}
  </section>;
}
