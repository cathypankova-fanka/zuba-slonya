import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../utils/soundEngine';
import { playVoice } from '../utils/voice';
import { Dress, Face, PrincessDoll, princesses, readOutfits } from './PrincessDoll';
import './RoyalLift.css';

export const stops = [
  ['pizza','Пиццерия'], ['fruitart','Фруктовые картинки'], ['wardrobe','Гардероб'],
  ['garden','Сад'], ['coloring','Раскраска'], ['salon','Салон красоты'],
  ['music','Музыкальная комната'], ['cake','Торт'], ['parade','Показ мод'],
] as const;
export type Stop = typeof stops[number][0];
export type Ride = { model: number; floor: number; inside: boolean };
const assets = (mode: Stop) => mode === 'salon' ? '/assets/princess/markers/face.webp'
  : mode === 'parade' ? '/assets/items/accessories/crown.webp' : `/assets/princess/markers/${mode}.webp`;

function Icon({mode}: {mode: Stop}) {
  return mode === 'wardrobe' ? <Dress id={0}/> : <img alt="" src={assets(mode)} draggable={false}/>;
}

type Props = { ride: Ride; setRide: (ride: Ride) => void; exit: () => void; enter: (mode:Stop) => void; soundEnabled:boolean };

export function RoyalLift({ ride, setRide, exit, enter, soundEnabled }: Props) {
  const { floor, model } = ride;
  const [outfits] = useState(readOutfits);
  const [target,setTarget] = useState<number|null>(null);
  const [passing,setPassing] = useState(floor);
  const [scene,setScene] = useState(floor);
  const [mode,name] = stops[floor-1];
  const audio = useRef<HTMLAudioElement>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms:number, fn:()=>void) => timers.current.push(window.setTimeout(fn,ms));
  function travel(to:number) {
    if (target !== null) return;
    if (to === floor) { enter(mode); return; }
    const distance = Math.abs(to-floor), direction=Math.sign(to-floor);
    setTarget(to);
    soundEngine.playGameFlip(soundEnabled);
    later(280,()=>setScene(to));
    for (let i=1;i<=distance;i++) {
      later(280 + i*560, () => {
        const f=floor + direction*i;
        setPassing(f);
        playVoice('d_'+f,soundEnabled,undefined,'replace');
      });
    }
    later(520+distance*560,()=>{
      setRide({...ride,floor:to});
      setTarget(null);
      if (audio.current && soundEnabled) {
        audio.current.volume=.46;
        audio.current.currentTime=0;
        audio.current.play().catch(()=>soundEngine.playStickerChime(true));
      }
    });
  }
  return <main className="royal-lift" aria-label="Лифт принцесс">
    <audio ref={audio} src="/assets/wardrobe/arrival.mp3" preload="auto"/>
    <button className="ride-exit" aria-label="Выйти из лифта" onClick={exit}><img src="/assets/design/ui/btn_back.webp" alt=""/></button>
    <div className="ride-guests">
      {princesses.map((n,i)=><button key={n} aria-label={n} aria-pressed={i===model} disabled={target!==null}
        onClick={()=>{setRide({...ride,model:i}); soundEngine.playGamePop(soundEnabled,i+4);}}><Face id={i}/></button>)}
    </div>
    <button className="ride-window" disabled={target!==null} aria-label={'Войти — '+name} onClick={()=>enter(mode)}>
      <span className="ride-strip" style={{transform:`translateY(${(scene-9)*100}%)`,transitionDuration:target?Math.abs(floor-target)*560+'ms':'0ms'}}>
        {Array.from({length:9},(_,i)=><span key={i} style={{backgroundPosition:`${(i%3)*50}% ${Math.floor(i/3)*50}%`}}/>)}
      </span>
      <span className={'ride-doors '+(target?'closed':'')}/>
      {target===null && <span className="ride-enter"><Icon mode={mode}/><svg viewBox="0 0 40 40"><path d="M9 20H31M21 10L31 20L21 30" fill="none" stroke="white" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/></svg></span>}
    </button>
    <div className={'ride-doll '+(target?'riding':'')} key={model}><PrincessDoll id={model} outfit={outfits[model]}/></div>
    <div className="ride-panel">
      <output aria-label="Текущий этаж">{passing}</output>
      {stops.map(([dest,label],i)=><button key={dest} aria-label={`${i+1} — ${label}`} aria-pressed={(target??floor)===i+1}
        disabled={target!==null} onClick={()=>travel(i+1)}><Icon mode={dest}/><b>{i+1}</b></button>)}
    </div>
  </main>;
}
