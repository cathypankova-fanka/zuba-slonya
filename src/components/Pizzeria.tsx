import { useGift } from '../home/collection';
import { earnSticker } from '../utils/wishes';
import type { CharacterItem } from '../data/characters';
import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, ChevronRight, Heart, Star, CircleGauge } from 'lucide-react';
import { PrincessDoll, readOutfits } from './PrincessDoll';
import { soundEngine as sound } from '../utils/soundEngine';
import './pizzeria.css';

const van = '/assets/items/pizza/van.webp';
const stamps = ['🌈','🦋','🍓','🌻'];
const friends = ['/assets/princess/helpers/zuba.webp','/assets/princess/helpers/slonya.webp'];

export function Guest({ id }: { id: number|CharacterItem }) {
  const [outfits] = useState(readOutfits);
  if(typeof id!=='number') return <img alt={id.name} draggable={false} src={id.imageSrc} className="h-full aspect-square object-cover object-top rounded-full mx-auto border-4 border-white"/>;
  return id < 4 ? <PrincessDoll id={id} outfit={outfits[id]} closeup/> :
    <img alt="" draggable={false} src={friends[id-4]} className="w-full h-full object-contain object-bottom"/>;
}

function Stars({ count }: { count: number }) {
  return <div className="pz-stars" aria-label={`Заказов выполнено: ${count}`}>
    {[0,1,2].map(n=><Star key={n} fill={n < count ? '#ffce30' : '#ead7bf'} color={n<count?'#f68a19':'#dbbea2'}/>)}
  </div>;
}

interface OrderProps {
  guest: number|CharacterItem;
  count: number;
  soundEnabled: boolean;
  dish: React.ReactNode;
}
export function Counter({ guest, count, dish, ingredients, start, book, change }: OrderProps & {
  change:()=>void; ingredients: string[]; start: (delivery:boolean)=>void; book: ()=>void;
}) {
  return <div className="pz-room">
    <Stars count={count%3}/>
    <button className="pz-customer" aria-label="Другой гость" onClick={change}><Guest id={guest}/></button>
    <button className="pz-cloud" aria-label="Принять заказ" onClick={()=>start(false)}>
      {dish}
      <div className="flex justify-center">{ingredients.map(src=><img key={src} src={src} alt=""/>)}</div>
    </button>
    <div className="pz-actions">
      <button className="pz-key" aria-label="Книга рецептов" onClick={book}><BookOpen size="65%" color="#b6542d"/></button>
      <button className="pz-key pz-green" aria-label="Подать в зале" onClick={()=>start(false)}>🍽️<Check size="32%" strokeWidth={4}/></button>
      <button className="pz-key pz-blue" aria-label="Заказ с доставкой" onClick={()=>start(true)}><img alt="" src={van}/><ChevronRight size="26%" strokeWidth={4}/></button>
    </div>
  </div>;
}

// Coordinates on the winding lane in town.webp, in percent.
const lane = [[21,88],[35,86],[49,82],[57,78],[62,72],[65,65],[64,59],[61,54],[55,48],[51,43],[51,39],[54,35],[60,32],[68,32],[76,31],[80,28],[81,25],[84,23]];
const end = lane.length-1;
function Drive({ soundEnabled, arrive, guest, stamp }: Pick<OrderProps,'guest'|'soundEnabled'> & {arrive:()=>void;stamp:string}) {
  const [pos,setPos] = useState(0);
  const target = useRef(0);
  const holding = useRef(false);
  const position=useRef(0);
  const [moving,setMoving] = useState(false);
  useEffect(()=>{
    if (!moving) return;
    let last = performance.now(), frame = 0, distance = position.current;
    const drive = (time:number)=>{
      const next = Math.min(holding.current ? end : target.current, distance + Math.min(64,time-last)*.0035);
      if ([4,9,13].some(n=>distance<n && next>=n)) sound.playStickerChime(soundEnabled);
      last=time; distance=next; position.current=next; setPos(next);
      if (next>=end || (!holding.current && next>=target.current)) setMoving(false);
      else frame=requestAnimationFrame(drive);
    };
    frame=requestAnimationFrame(drive);
    return ()=>cancelAnimationFrame(frame);
  },[moving,soundEnabled]);
  useEffect(()=>{
    if(pos<end) return;
    sound.playGameReward(soundEnabled);
    const timer=setTimeout(arrive,750);
    return ()=>clearTimeout(timer);
  },[pos, soundEnabled, arrive]);
  const i=Math.min(end-1,Math.floor(pos));
  const [x,y]=lane[i].map((v,k)=>v+(lane[i+1][k]-v)*(pos-i));
  const advance=()=>{
    target.current=[4,9,13,end].find(n=>n>Math.max(pos,target.current)) ?? end;
    sound.playGamePop(soundEnabled,3);
    setMoving(true);
  };
  return <div className="pz-room pz-town">
    <button className="pz-controls" aria-label="Вести фургон" onPointerDown={e=>{
      e.currentTarget.setPointerCapture(e.pointerId); holding.current=true; advance();
    }} onLostPointerCapture={()=>holding.current=false} onPointerUp={()=>holding.current=false}
      onClick={e=>{if(e.detail===0) advance()}}>
      <span className="pz-destination"><span>{stamp}</span><ChevronRight/><Guest id={guest}/></span>
      <span className="pz-map">
      <span className="pz-address"><Guest id={guest}/></span>
      {lane.map(([left,top],n)=>n>pos && n<end && <span key={n} className="pz-dot" style={{left:left+'%',top:top+'%'}}>
        {[4,9,13].includes(n)&&<Star color="white" fill="#ffb400"/>}
      </span>)}
      <span className="pz-truck" style={{left:x+'%',top:y+'%',transform:`translate(-50%,-85%) scaleX(${i>=6 && i<=9?-1:1})`}}>
        <img src={van} alt="" draggable={false} className={moving?'':'animate-bounce'}/>
      </span>
      </span>
      <span className="pz-pedal"><CircleGauge/><span>{[4,9,13].map(n=><Star key={n} fill={pos>=n?'#ffcd21':'#adcedd'}/>)}</span></span>
    </button>
  </div>;
}

export function FinishOrder({ dish, guest, count, soundEnabled, delivery, next, cut }: OrderProps & {cut:number; delivery:boolean; next:()=>void}) {
  const [phase,setPhase]=useState<'pack'|'drive'|'eat'|'happy'>(delivery?'pack':'eat');
  useGift(phase==='happy');
  const [stamp,setStamp]=useState('');
  const [bites,setBites]=useState(0);
  const arrive=React.useCallback(()=>setPhase('eat'),[]);
  useEffect(()=>{
    if(!stamp) return;
    const timer=setTimeout(()=>setPhase('drive'),1150);
    return ()=>clearTimeout(timer);
  },[stamp]);
  const eat=()=>{
    sound.playGameChomp(soundEnabled);
    setBites(bites+1);
    if(bites===2){
      setPhase('happy');
      if(typeof guest!=='number')earnSticker(guest.id,'pizza');
      sound.playGameReward(soundEnabled);
    }
  };
  if(phase==='drive') return <Drive stamp={stamp} guest={guest} soundEnabled={soundEnabled} arrive={arrive}/>;
  if(phase==='pack') return <div className="pz-room pz-pack">
    <div className="pz-carton">{dish}<div className={'pz-lid '+(stamp?'closed':'')}>{stamp}</div></div>
    <div className="pz-actions">{stamps.map(s=><button key={s} disabled={!!stamp} aria-label={'Наклейка '+s}
      className="pz-key" onClick={()=>{setStamp(s);sound.playGameFlip(soundEnabled)}}>{s}</button>)}</div>
  </div>;
  const happy=phase==='happy';
  return <div className={'pz-room '+(delivery?'pz-outside':'')}>
    <Stars count={happy ? count%3+1 : count%3}/>
    <div className="pz-customer pz-center" key={bites}><Guest id={guest}/></div>
    {!happy ? <button className="pz-plate" aria-label="Угостить гостя" onClick={eat}>
      <div style={{maskImage:`conic-gradient(from ${90+cut*180/Math.PI}deg, transparent ${bites*120}deg, black 0)`}}>{dish}</div>
      {stamp && <span>{stamp}</span>}
    </button> : <>
      {[...Array(count%3===2?24:10)].map((_,i)=><Heart key={i} className="pz-love" color="white" fill={['#ff4781','#ffae28','#ee76ff'][i%3]}
        style={{left:(i*37%94)+'%',animationDelay:i*.085+'s'}}/>)}
      <div className="pz-actions"><button className="pz-key pz-green" aria-label="Следующий гость" onClick={next}>🍕<ChevronRight size="35%" strokeWidth={4}/></button></div>
    </>}
  </div>;
}
