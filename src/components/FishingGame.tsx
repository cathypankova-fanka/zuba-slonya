import React, { useEffect, useRef, useState } from 'react';
import { CharacterItem } from '../data/characters';
import { soundEngine } from '../utils/soundEngine';
import { playVoice, stopVoice, whenVoiceIdle } from '../utils/voice';
import { CookScreen, GestureHint, sparkleBurst, useStepHint } from './CookKit';
import { Celebrate, HeroFace, shuffle } from './PlayKit';
import './FishingGame.css';

type Fish = { n:number; species:number };
type Round = { number:number|null; need:number; fish:Fish[] };
const reef="url('/assets/lagoon/reef.webp') center / cover";
const roll=(min:number,max:number)=>min+Math.floor(Math.random()*(max-min+1));

function rounds():Round[]{
  return [roll(1,5),null,roll(3,9),null,roll(1,9)].map((number,i)=>{
    const need=number?roll(2,3):i===1?roll(2,3):roll(3,5);
    const others=shuffle([1,2,3,4,5,6,7,8,9].filter(n=>n!==number));
    const species=shuffle([0,1,2,3,4,5,6,7,8]);
    const fish=species.slice(0,7).map((s,k)=>({species:s,n:number&&k<need?number:others[k]}));
    return {number,need,fish:shuffle(fish)};
  });
}

function Sprite({fish,numbered=false}:{fish:Fish;numbered?:boolean}){
  const s=fish.species;
  return <span className="lagoon-fish">
    <i style={{backgroundPosition:`${(s%3)*50}% ${Math.floor(s/3)*50}%`}}/>
    {numbered&&<b>{fish.n}</b>}
  </span>;
}

type Drag = {pointer:number;x:number;y:number;fish?:Fish};
type Props = {character:CharacterItem;soundEnabled:boolean};

export function FishingGame({character,soundEnabled}:Props){
  const [tasks,setTasks]=useState(rounds);
  const [index,setIndex]=useState(0);
  const [collection,setCollection]=useState<Fish[]>([]);
  const [caught,setCaught]=useState<Fish[]>([]);
  const [counting,setCounting]=useState(0);
  const [wrong,setWrong]=useState<Fish>();
  const [drag,setDrag]=useState<Drag>();
  const gesture=useRef<Drag | undefined>(undefined);
  const pond=useRef<HTMLDivElement>(null);
  const goal=useRef<HTMLButtonElement>(null);

  const slots=useRef<(HTMLSpanElement|null)[]>([]);
  const task=tasks[index];
  const complete=task && caught.length===task.need;
  const target=task?.fish.find(f=>!caught.includes(f)&&(!task.number||task.number===f.n));
  const hint=useStepHint(index+'-'+caught.length,4000,9500,!!target&&!drag&&!complete);

  // The shared voice player only retains one pending clip. Keep the count in
  // order even when several fish are tapped before one number finishes.
  const queue=useRef<string[]>([]);
  const speaking=useRef(false);
  const alive=useRef(true);
  function speak(...clips:string[]){
    if(!soundEnabled)return;
    queue.current.push(...clips);
    if(speaking.current)return;
    function next(){
      const clip=queue.current.shift();
      if(!clip||!alive.current){speaking.current=false;return}
      if(!task.number&&clip.startsWith('d_'))setCounting(Number(clip.slice(2)));
      speaking.current=true;
      playVoice(clip,true,undefined,'replace');
      whenVoiceIdle(next);
    }
    next();
  }
  function cancelSpeech(){
    queue.current=[];
    if(speaking.current)stopVoice();
    speaking.current=false;
  }
  function announce(){
    if(!task||speaking.current)return;
    if(task.number)speak('fi_find','d_'+task.number);
    else speak('fi_count');
  }
  useEffect(()=>{
    alive.current=true;
    if(!task)return;
    if(index===0)speak('fi_start','fi_find','d_'+task.number);
    else announce();
    return ()=>{alive.current=false;cancelSpeech()};
  },[task]);
  useEffect(()=>{
    if(!complete)return;
    let cancelled=false;
    const advance=()=>{
      if(cancelled)return;
      if(!task.number&&speaking.current){timer=window.setTimeout(advance,100);return}
      setCounting(0);setCaught([]);setIndex(i=>i+1);
    };
    let timer=window.setTimeout(advance,1150);
    return ()=>{cancelled=true;window.clearTimeout(timer)};
  },[complete]);
  useEffect(()=>{
    if(!wrong)return;
    const timer=window.setTimeout(()=>setWrong(undefined),650);
    return ()=>window.clearTimeout(timer);
  },[wrong]);

  function catchFish(f:Fish,x:number,y:number){
    if(complete||caught.includes(f))return;
    if(task.number&&f.n!==task.number){
      setWrong(f);
      soundEngine.playGamePop(soundEnabled,2);
      if(!speaking.current)speak('fi_wrong','d_'+task.number);
      return;
    }
    setWrong(undefined);
    const slot=slots.current[caught.length];
    if(slot){
      const r=slot.getBoundingClientRect();
      const dx=x-r.left-r.width/2,dy=y-r.top-r.height/2;
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        slot.animate([
          {transform:`translate(${dx}px,${dy}px) scale(2)`},
          {transform:`translate(${dx*.5}px,${dy*.5-45}px) rotate(-18deg) scale(1.6)`},
          {transform:'none'}
        ],{duration:480,easing:'ease-out'});
      }
      sparkleBurst(x,y,10);
    }
    setCaught(list=>[...list,f]);
    setCollection(list=>[...list,f]);
    soundEngine.playGamePop(soundEnabled,4+caught.length);
    if(caught.length===0)cancelSpeech();
    if(!task.number)speak('d_'+(caught.length+1));
    else if(!speaking.current)speak('fi_yes');
    if(caught.length+1===task.need)soundEngine.playGameReward(soundEnabled);
  }
  function track(e:React.PointerEvent){
    const g=gesture.current;
    if(!g||g.pointer!==e.pointerId)return;
    const x=e.clientX,y=e.clientY;
    if(!g.fish){
      const cell=document.elementFromPoint(x,y)?.closest<HTMLButtonElement>('[data-swimmer]');
      if(cell&&pond.current?.contains(cell)){
        g.fish=task.fish[Number(cell.dataset.swimmer)];
        soundEngine.playGamePop(soundEnabled,7);
      }
    }
    g.x=x;g.y=y;
    setDrag({...g});
  }
  function release(e:React.PointerEvent){
    const g=gesture.current;
    if(!g||g.pointer!==e.pointerId)return;
    if(e.type==='pointerup'){
      track(e);
      if(g.fish)catchFish(g.fish,g.x,g.y);
    }
    gesture.current=undefined;
    setDrag(undefined);
  }
  if(!task)return <CookScreen stepKey="done" stepIdx={tasks.length} total={tasks.length} bg={reef}>
    <Celebrate hero={character} runKey={collection.length} soundEnabled={soundEnabled}
      onRestart={()=>{setTasks(rounds());setCollection([]);setIndex(0)}}>
      <div className="lagoon-school">{collection.map((f,i)=><Sprite key={i} fish={f}/>)}</div>
    </Celebrate>
  </CookScreen>;

  return <CookScreen stepKey={'lagoon-'+index} stepIdx={index} total={tasks.length} bg={reef}>
    <div className="lagoon" data-complete={complete}>
      <button className="lagoon-order" aria-label={task.number?'Найди цифру '+task.number:'Поймай рыбок: '+task.need} onClick={announce}>
        <HeroFace key={caught.length} hero={character} emotion={caught.length?'joy':'curious'} size="var(--portrait)" className={caught.length?'animate-pop-in':''}/>
        <img src="/assets/items/play/bucket.webp" alt=""/>
        {task.number&&<strong>{task.number}</strong>}
        {Array.from({length:task.need},(_,i)=><span className="lagoon-slot" data-counting={i+1===counting} key={i} ref={el=>{slots.current[i]=el}}>
          {caught[i]&&<Sprite fish={caught[i]}/>}
        </span>)}
      </button>
      <div ref={pond} className="lagoon-water" onPointerDown={e=>{
        if(!e.isPrimary||e.button!==0||complete||gesture.current)return;
        e.currentTarget.setPointerCapture(e.pointerId);
        gesture.current={pointer:e.pointerId,x:e.clientX,y:e.clientY};
        track(e);
      }} onPointerMove={track} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
        {task.fish.map((f,i)=><div className="lagoon-lane" key={i}>
          {!caught.includes(f)&&<button type="button" ref={f===target?goal:undefined} disabled={complete}
            aria-label={task.number?'Рыбка '+f.n:'Рыбка'} data-swimmer={i}
            className={wrong===f?'escaped':''} style={{opacity:drag?.fish===f?0:1,animationDelay:-i*1.7+'s'}}
            onClick={e=>{
              if(e.detail!==0||gesture.current)return;
              const r=e.currentTarget.getBoundingClientRect();
              catchFish(f,r.left+r.width/2,r.top+r.height/2);
            }}>
            <Sprite fish={f} numbered={!!task.number}/>
          </button>}
        </div>)}
        {!drag&&<span className="lagoon-float"/>}
      </div>
      {drag&&<div className="lagoon-line" style={{left:drag.x,top:drag.y}}>
        <span className="lagoon-float"/>
        {drag.fish&&<Sprite fish={drag.fish} numbered={!!task.number}/>}
      </div>}
      <GestureHint show={hint} kind="tap" target={goal}/>
    </div>
  </CookScreen>;
}
