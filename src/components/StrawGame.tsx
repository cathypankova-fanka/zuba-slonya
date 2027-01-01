import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { playVoice } from '../utils/voice';
import { CharacterItem } from '../data/characters';
import { soundEngine } from '../utils/soundEngine';
import { getDrinkExtraAssetUrl } from '../utils/itemAssets';
import { CookScreen, GestureHint, sparkleBurst, useStepHint } from './CookKit';
import { Celebrate, HeroFace, say, shuffle } from './PlayKit';
import './StrawGame.css';

const juices=[
  ['orange_fruit','Апельсин','#ffcf33','#ff600e'],
  ['apple_sticker','Яблоко','#ceff65','#64af03'],
  ['strawberry','Клубника','#ff9dc9','#ff2254'],
  ['cherry','Вишня','#ef82ff','#9e1d8b'],
  ['pineapple','Ананас','#fff7a4','#ffaf00'],
  ['watermelon','Арбуз','#ff8585','#ee1647'],
];
const strawColors=['Красная','Голубая','Фиолетовая','Зелёная'];
const straw=getDrinkExtraAssetUrl('straw');
const fruit=(id:number)=>`/assets/items/accessories/${juices[id][0]}.webp`;
const menu=()=>[...shuffle([0,1,2,3,4,5]),...shuffle([0,1,2,3])];
const lanes=3;
const sprintAt=5;
type Drag={pointer:number;color:number;x:number;y:number};

export function StrawGame({character,soundEnabled}:{character:CharacterItem;soundEnabled:boolean}){
  const [round,setRound]=useState(0);
  const [order,setOrder]=useState(menu);
  const [cups,setCups]=useState([0,1,2]);
  const [finished,setFinished]=useState<number[]>([]);
  const [color,setColor]=useState(0);
  const [drinking,setDrinking]=useState<Record<number,number>>({});
  const [drag,setDrag]=useState<Drag>();
  const [aim,setAim]=useState<number>();
  const held=useRef<Drag|null>(null);
  const timer=useRef<number[]>([]);
  const locked=useRef(new Set<number>());
  const buttons=useRef<(HTMLButtonElement|null)[]>([]);
  const counter=useRef<HTMLDivElement>(null);
  const first=useRef<HTMLButtonElement>(null);
  const tray=useRef<HTMLButtonElement>(null);
  const count=finished.length;
  const done=count===order.length;
  const fast=count>=sprintAt;
  const pace=fast ? 2+(count-sprintAt)*.1 : 1+count*.05;
  const free=cups.find(i=>i<order.length&&drinking[i]===undefined);
  const hint=useStepHint(round+'-'+count,3200,8500,!done&&!drag&&free!==undefined);

  useEffect(()=>{
    say('st_start',soundEnabled);
    return ()=>{timer.current.forEach(clearTimeout);timer.current=[]};
  },[round]);
  function drink(i:number,tint:number){
    if(locked.current.has(i)||i>=order.length)return;
    locked.current.add(i);
    setDrinking(prev=>({...prev,[i]:tint}));
    soundEngine.playGamePop(soundEnabled,4);
    for(const delay of [210,670])timer.current.push(window.setTimeout(()=>soundEngine.playSlurp(soundEnabled),delay));
    timer.current.push(window.setTimeout(()=>{
      const box=buttons.current[i]?.getBoundingClientRect();
      if(box)sparkleBurst(box.left+box.width/2,box.top+box.height/2,14);
      soundEngine.playGameOk(soundEnabled,i);
      setFinished(prev=>[...prev,order[i]]);
      setCups(prev=>prev.map(id=>id===i?i+lanes:id));
    },1350));
  }
  // Keep the current position when speeding up. Changing animationDuration
  // would also remap elapsed time and jump out from under a child's finger.
  useLayoutEffect(()=>{
    counter.current?.querySelectorAll('.juice-lane').forEach(lane=>{
      lane.getAnimations().forEach(a=>a.updatePlaybackRate(pace));
    });
  },[cups,pace]);
  useEffect(()=>{
    if(fast&&!matchMedia('(prefers-reduced-motion: reduce)').matches)playVoice('st_fast',soundEnabled,undefined,'replace');
  },[fast]);
  useEffect(()=>{
    if(done)say('st_ok',soundEnabled);
  },[done]);
  function at(x:number,y:number){
    let best:number|undefined, distance=Infinity;
    for(const i of cups){
      const r=buttons.current[i]?.getBoundingClientRect();
      if(!r||locked.current.has(i))continue;
      const dx=Math.abs(x-r.left-r.width/2),dy=Math.abs(y-r.top-r.height/2);
      if(dx>r.width/2+17||dy>r.height/2+20)continue;
      const d=Math.hypot(dx,dy);
      if(d<distance){best=i;distance=d}
    }
    return best;
  }
  function move(e:React.PointerEvent){
    const g=held.current;
    if(!g||g.pointer!==e.pointerId)return;
    if(!drag&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<8)return;
    setDrag({...g,x:e.clientX,y:e.clientY});
    setAim(at(e.clientX,e.clientY));
  }
  function end(e:React.PointerEvent){
    const g=held.current;
    if(!g||e.pointerId!==g.pointer)return;
    if(e.type==='pointerup'){
      const id=at(e.clientX,e.clientY);
      if(id!==undefined)drink(id,g.color);
    }
    held.current=null;setDrag(undefined);setAim(undefined);
  }
  function restart(){
    locked.current.clear();setDrinking({});setFinished([]);setOrder(menu());setCups([0,1,2]);
    setRound(r=>r+1);
  }
  return <CookScreen stepKey={'juice-'+round} stepIdx={0} total={0} bg="url('/assets/cook/juice-bar.webp') center / 100% 100%">
    {done?<Celebrate hero={character} runKey={round} soundEnabled={soundEnabled} onRestart={restart}/>:
    <div className="juice-game">
      <div className="juice-score" role="progressbar" aria-label="Выпито" aria-valuenow={count} aria-valuemax={order.length}>
        <HeroFace key={count} hero={character} emotion={count?'joy':'curious'} size="var(--guest)" className="animate-pop-in"/>
        {order.map((_,i)=><span key={i}>{i<count&&<img src={fruit(finished[i])} alt="" className="animate-pop-in"/>}</span>)}
      </div>
      <div className="juice-counter" ref={counter} data-fast={fast}>
        {cups.map(i=>{
          if(i>=order.length)return null;
          const id=order[i], [,name,top,bottom]=juices[id];
          const sipping=drinking[i]!==undefined;
          return <div key={i%lanes} className="juice-lane" data-slot={i%lanes} data-still={sipping||aim===i}>
            <button type="button" key={i} className="juice-glass" ref={el=>{buttons.current[i]=el;if(i===free)first.current=el}}
              aria-label={name} disabled={sipping} data-aim={aim===i}
              onPointerDown={e=>{if(e.isPrimary&&e.button===0)drink(i,color)}}
              onClick={e=>{if(!e.detail)drink(i,color)}}>
              <span className="juice-liquid"><span style={{background:`linear-gradient(${top},${bottom})`}}>
                {[0,1,2,3].map(k=><i key={k} style={{left:(15+20*k)+'%',animationDelay:(-.25*k)+'s'}}/>)}
              </span></span>
              {sipping&&<img className="juice-straw" src={straw} data-tint={drinking[i]} alt=""/>}
              <img src="/assets/pour/glass.webp" alt="" className="juice-shell"/>
              <img src={fruit(id)} alt="" className="juice-slice"/>
              <span className="juice-face"><i/><i/></span>
            </button>
          </div>;
        })}
      </div>
      <div className="juice-tray">
        {strawColors.map((name,i)=><button type="button" key={i} ref={i===color?tray:undefined} aria-label={name+' трубочка'} aria-pressed={i===color}
          onClick={()=>setColor(i)}
          onPointerDown={e=>{
            if(!e.isPrimary||e.button!==0||held.current)return;
            e.currentTarget.setPointerCapture(e.pointerId);
            held.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,color:i};
            setColor(i);soundEngine.playGamePop(soundEnabled,i+2);
          }} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
          <img src={straw} alt="" data-tint={i} draggable={false}/>
        </button>)}
      </div>
      {drag&&<img className="juice-carry" src={straw} alt="" data-tint={drag.color} style={{left:drag.x,top:drag.y}}/>}
      <GestureHint show={hint} kind="drag" from={tray} target={first}/>
    </div>}
  </CookScreen>;
}
