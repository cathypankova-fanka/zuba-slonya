import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Dices, Images, RotateCw, Snowflake, X } from 'lucide-react';
import confetti from 'canvas-confetti';
import { CHARACTERS, type CharacterItem } from '../data/characters';
import { recordGameMistake, recordRoundComplete } from '../data/miniGamesData';
import { useGift } from '../home/collection';
import { soundEngine as sound } from '../utils/soundEngine';
import { playVoice, sayRandom } from '../utils/voice';
import { earnSticker } from '../utils/wishes';
import { GestureHint, sparkleBurst, useStepHint } from './CookKit';
import { Item, Postcard, WalkingFriend } from './WalkingFriend';
import {
  accessory, deal, forecast, outfits, readAlbum, savePhoto, seasons, star, wardrobe,
  type Garment, type Snapshot, type Weather,
} from './weatherLooks';
import './WeatherDressGame.css';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const person = (id:string) => CHARACTERS.find(c=>c.id===id)!;
type Panel = 'guests'|'album';
type Select = (hero:string,weather:Weather) => void;

function SkyIcon({weather}:{weather:Weather}) {
  return weather==='snow' ? <Snowflake/> : <img alt="" src={accessory(weather==='sun'?'sun':'cloud_sticker')}/>;
}

function Sky({weather}:{weather:Weather}) {
  return <div className="outing-sky" aria-hidden="true">
    {Array.from({length:weather==='sun'?12:40},(_,i)=><i key={i} style={{
      left:(i*37%100)+'%',top:(i*13%100)+'%',
      animationDelay:-(i*17%60)/10+'s',animationDuration:(weather==='rain'?.7+i%4/9:3+i%5)+'s',
    }}/>)}
  </div>;
}

function Gallery({panel,album,hero,weather,start,close}:{
  panel:Panel;album:Snapshot[];hero:string;weather:Weather;start:Select;close:()=>void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index,setIndex] = useState(0);
  const pic = album[index];
  useEffect(()=>{
    const d = dialog.current!;
    d.showModal();
    return ()=>d.close();
  },[]);
  const turn = (step:number) => setIndex(i=>(i+album.length+step)%album.length);
  return <dialog ref={dialog} className="outing-picker" aria-label={panel==='guests'?'С кем гуляем':'Альбом прогулок'} onCancel={close}>
    <nav>
      {panel==='guests' && <button aria-label="Случайный герой" onClick={()=>{
        const other = CHARACTERS.filter(c=>c.id!==hero);
        start(other[Math.floor(Math.random()*other.length)].id,weather);
      }}><Dices/></button>}
      {panel==='album' && <>
        <button aria-label="Предыдущая открытка" disabled={album.length===1} onClick={()=>turn(-1)}><ChevronLeft/></button>
        <span className="outing-count">{index+1} / {album.length}</span>
        <button aria-label="Следующая открытка" disabled={album.length===1} onClick={()=>turn(1)}><ChevronRight/></button>
      </>}
      <button aria-label="Закрыть" onClick={close}><X/></button>
    </nav>
    {panel==='guests' ? <div className="outing-guests">
      {CHARACTERS.map(c=><button key={c.id} aria-label={c.name} aria-pressed={hero===c.id} style={{background:c.accentBg}}
        onClick={()=>c.id===hero ? close() : start(c.id,weather)}>
        <img alt="" src={c.imageSrc} draggable={false}/>
        {album.some(p=>p.hero===c.id && p.weather===weather) && <img className="outing-medal" src={star} alt=""/>}
      </button>)}
    </div> : <button className="outing-photo" key={index} aria-label={'Ещё раз — '+person(pic.hero).name+' — '+forecast[pic.weather].name}
      onClick={()=>start(pic.hero,pic.weather)}>
      <Postcard photo={pic}/><RotateCw/>
    </button>}
  </dialog>;
}

export function WeatherDressGame({initialCharacter,soundEnabled:audio}:{
  initialCharacter:CharacterItem; soundEnabled:boolean;
}) {
  const [round,setRound] = useState({hero:initialCharacter.id,weather:'sun' as Weather,id:0});
  const [panel,setPanel] = useState<Panel|null>(null);
  const [album,setAlbum] = useState(readAlbum);
  const {hero,weather} = round;
  const start:Select = (next,sky)=>{
    setPanel(null);
    setRound({hero:next,weather:sky,id:round.id+1});
    sound.playGameFlip(audio);
    if(next!==hero)playVoice('hero_'+next,audio,undefined,'replace');
  };
  return <section className="outing" data-sky={weather} aria-label="По погоде">
    <Sky key={weather} weather={weather}/>
    <div className="outing-tools">
      <nav aria-label="Погода">
        {seasons.map(s=><button key={s} aria-label={forecast[s].name} aria-pressed={s===weather} data-sky={s}
          onClick={()=>s!==weather ? start(hero,s) : playVoice('weather_q_'+s,audio)}>
          <SkyIcon weather={s}/>
          {album.some(p=>p.hero===hero && p.weather===s) && <img className="outing-medal" src={star} alt=""/>}
        </button>)}
      </nav>
      <button aria-label="Выбрать героя" onClick={()=>setPanel('guests')}><img alt="" src={person(hero).imageSrc}/></button>
      <button aria-label="Открыть альбом" disabled={!album.length} onClick={()=>setPanel('album')}><Images/></button>
    </div>
    <Walk key={round.id} hero={hero} weather={weather} audio={audio} paused={!!panel} start={start}
      save={photo=>setAlbum(savePhoto(album,photo))} browse={()=>setPanel('album')}/>
    {panel && <Gallery panel={panel} album={album} hero={hero} weather={weather} start={start} close={()=>setPanel(null)}/>}
  </section>;
}

type Point = {x:number; y:number};
type Grip = Point & {id:number; moved:boolean};
type Drag = Point & {item:Garment; over:boolean};

function Walk({hero,weather,audio,paused,start,save,browse}:{
  hero:string;weather:Weather;audio:boolean;paused:boolean;start:Select;save:(photo:Snapshot)=>void;browse:()=>void;
}) {
  const [sets] = useState(()=>deal(weather));
  const [clothes,setClothes] = useState<string[]>(['','','']);
  const [step,setStep] = useState(0);
  const [wrong,setWrong] = useState('');
  const [laugh,setLaugh] = useState(false);
  const [drag,setDrag] = useState<Drag|null>(null);
  const [found,setFound] = useState<number[]>([]);
  const grip = useRef<Grip|null>(null);
  const timer = useRef<number>(0);
  const actor = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const cover = useRef<HTMLButtonElement>(null);
  const clean = useRef(true);
  const answers = outfits[weather][step]?.items;
  const dressed = step===3;
  const done = found.length===3;
  const next = seasons[(seasons.indexOf(weather)+1)%seasons.length];
  const photo = {hero,weather,clothes};
  const idle = useStepHint(step+'-'+found.length,3500,5800,!paused && !done && !drag);
  const guide = !paused && !done && !drag && (idle || !!wrong);
  const suggestion = sets[step]?.find(item=>answers.includes(item) && item.id!==clothes[step]);
  useGift(done);
  useEffect(()=>{
    const t=window.setTimeout(()=>playVoice('weather_q_'+weather,audio),420);
    return ()=>{clearTimeout(t);clearTimeout(timer.current)};
  },[weather,audio]);
  function react(miss='') {
    clearTimeout(timer.current);
    setWrong(miss);
    setLaugh(!miss);
    timer.current=window.setTimeout(()=>{setWrong('');setLaugh(false)},miss ? 2400 : 760);
  }
  function select(index:number) {
    setWrong('');setStep(index);
    sound.playGameFlip(audio);
  }
  function wear(item:Garment) {
    if(!answers.includes(item)){
      clean.current=false;
      recordGameMistake('weather');
      sound.playGamePop(audio,0);
      sayRandom('weather_wrong',2,audio);
      react(item.id);
      return;
    }
    const updated=clothes.slice();
    updated[step]=item.id;
    setClothes(updated);
    const missing=updated.indexOf('');
    setStep(missing===-1?3:missing);
    react();
    sound.playGameOk(audio,step);
    if (missing===-1) sayRandom('weather_ok',2,audio);
    const b=actor.current!.getBoundingClientRect();
    if(!reduced()) sparkleBurst(b.left+b.width*.5,b.top+b.height*.54,9);
  }
  function onFriend(x:number,y:number) {
    const b=actor.current!.getBoundingClientRect();
    return x>=b.left-24 && x<=b.right+24 && y>=b.top-8 && y<=b.bottom+16;
  }
  function release(e:React.PointerEvent) {
    if(e.pointerId!==grip.current?.id)return;
    grip.current=null;
    setDrag(null);
  }
  const bind=(item:Garment)=>({
    onPointerDown(e:React.PointerEvent<HTMLButtonElement>){
      if(!e.isPrimary || e.button!==0 || grip.current)return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      grip.current={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
      setWrong('');
      sound.playGamePop(audio,1);
    },
    onPointerMove(e:React.PointerEvent){
      const g=grip.current;
      if(!g || g.id!==e.pointerId)return;
      const x=e.clientX,y=e.clientY;
      if(!g.moved && Math.hypot(x-g.x,y-g.y)<10)return;
      g.moved=true;
      const over=onFriend(x,y);
      if(over && !drag?.over)sound.playGameAnticipate(audio);
      setDrag({item,x,y,over});
    },
    onPointerUp(e:React.PointerEvent){
      const g=grip.current;
      if(!g || g.id!==e.pointerId)return;
      const x=e.clientX,y=e.clientY;
      release(e);
      if((!g.moved && Math.hypot(x-g.x,y-g.y)<10) || onFriend(x,y))wear(item);
    },
    onPointerCancel:release,onLostPointerCapture:release,
    onClick(e:React.MouseEvent){if(!e.detail && !grip.current)wear(item)},
  });
  function celebrate(){
    sound.playGameReward(audio);
    if(!reduced())void confetti({particleCount:62,spread:110,origin:{y:.63},disableForReducedMotion:true});
  }
  function reveal(updated:number[]) {
    setFound(updated);react();
    if(weather==='rain')sound.playBubblePop(audio);
    else sound.playGamePop(audio,3+2*found.length);
    if(updated.length===3){
      save(photo);
      recordRoundComplete('weather',clean.current);
      earnSticker(hero,'weather');
      celebrate();
      sayRandom('win',6,audio);
    }
  }
  return <div className="outing-play" data-step={step} data-done={done}>
    <div className="outing-stage">
      {!done && <div className="outing-layers">
        {outfits[weather].map((s,i)=><button key={s.name} aria-label={s.name}
          aria-pressed={step===i} disabled={!clothes[i] && step!==i} onClick={()=>select(i)}>
          <Item item={wardrobe.get(clothes[i]) ?? s.items[0]}/>
          {clothes[i] && <Check/>}
        </button>)}
      </div>}
      <button className="outing-model" data-over={drag?.over} data-laugh={laugh} ref={actor}
        aria-label={done?'Салют':'Подсказать'} onClick={()=>{
          if(done) celebrate();
          else {react('hint');sound.playGamePop(audio,2)}
        }}>
        <WalkingFriend {...photo} laugh={laugh}/>
      </button>
      {done && <img className="outing-rainbow" alt="" src={accessory('rainbow')}/>}
    </div>
    <div className="outing-tray">
      {!dressed ? <div className="outing-items" key={step}>
        {sets[step].map(item=><button key={item.id} aria-label={item.name} data-choice={item.id}
          data-pick={item===drag?.item} data-wrong={wrong===item.id} data-guide={guide && suggestion===item}
          ref={suggestion===item ? first : undefined} {...bind(item)}>
          <Item item={item}/>
          {clothes[step]===item.id && <Check/>}
        </button>)}
      </div> : <Hunt weather={weather} found={found} reveal={reveal} target={cover} guide={guide} audio={audio}/>}
      {done && <div className="outing-finish">
        <button aria-label="Снова одеваться" onClick={()=>start(hero,weather)}><RotateCw/></button>
        <button aria-label="Посмотреть открытку" onClick={browse}><Postcard photo={photo}/></button>
        <button aria-label="Другая погода" onClick={()=>start(hero,next)}><SkyIcon weather={next}/><ChevronRight/></button>
      </div>}
    </div>
    {drag && <span className="outing-carry" style={{left:drag.x,top:drag.y}}><Item item={drag.item}/></span>}
    <GestureHint show={guide && !reduced()} target={dressed?cover:actor} from={first} kind={dressed?'tap':'drag'} noRing/>
  </div>;
}

function Hunt({weather,found,reveal,target,guide,audio}:{
  weather:Weather;found:number[];reveal:(indices:number[])=>void;target:React.RefObject<HTMLButtonElement|null>;
  guide:boolean;audio:boolean;
}) {
  const {friends,cover}=forecast[weather];
  const first=friends.findIndex((_,i)=>!found.includes(i));
  const opened=useRef(new Set(found));
  const pointer=useRef<(Point & {id:number})|null>(null);
  const open=(indices:number[])=>{
    const before=opened.current.size;
    indices.forEach(i=>opened.current.add(i));
    if(opened.current.size!==before)reveal([...opened.current]);
  };
  const visit=(e:React.PointerEvent<HTMLDivElement>)=>{
    const last=pointer.current;
    if(!last || last.id!==e.pointerId || opened.current.size===3)return;
    // A quick swipe can cross an entire shell between two touch events.
    const dx=e.clientX-last.x,dy=e.clientY-last.y;
    const hits:number[]=[];
    const buttons=e.currentTarget.children;
    for(let i=0;i<buttons.length;i++){
      const b=buttons[i].getBoundingClientRect();
      const x=b.left+b.width/2-last.x,y=b.top+b.height/2-last.y;
      const t=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy || 1)));
      if(Math.abs(x-t*dx)<=b.width/2 && Math.abs(y-t*dy)<=b.height/2)hits.push(i);
    }
    last.x=e.clientX;last.y=e.clientY;
    open(hits);
  };
  return <div className="outing-hunt"
    onPointerDown={e=>{
      if(!e.isPrimary || e.button!==0)return;
      pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY};
      e.currentTarget.setPointerCapture(e.pointerId);
      visit(e);
    }}
    onPointerMove={visit} onPointerUp={visit} onLostPointerCapture={e=>{if(pointer.current?.id===e.pointerId)pointer.current=null}}>
    {friends.map((id,i)=><button key={id} ref={i===first?target:undefined} data-free={found.includes(i)}
      aria-label={cover+' '+(i+1)} data-guide={guide && i===first}
      onClick={e=>{if(!e.detail)open([i])}}
      onPointerDown={e=>{
        if(!found.includes(i))return;
        sound.playGamePop(audio,3+i);
        if(!reduced())sparkleBurst(e.clientX,e.clientY,6);
      }}>
      <img className="outing-animal" alt="" src={accessory(id)}/>
      {!found.includes(i) && (weather==='sun'
        ? <img className="outing-shell" src="/assets/items/facepaint/ocean_shell.webp" alt=""/>
        : <span className="outing-ball">{weather==='snow' && <Snowflake/>}</span>)}
    </button>)}
  </div>;
}
