import React,{useEffect,useRef,useState} from 'react';
import {ChevronRight, Music2, Moon, Sun, X} from 'lucide-react';
import {art} from '../home/collection';
import {scenes} from '../data/puzzles';
import {soundEngine} from '../utils/soundEngine';
import {playParade,readSong} from '../utils/paradeSong';
import {useMusicBreak} from '../utils/backgroundMusic';
import {Face,PrincessDoll,princesses,readOutfits,tryOn} from './PrincessDoll';
import {finishes,toolArt} from './projects';
import {sparkleBurst} from './CookKit';
import './PalaceWing.css';

const wing=[
  {title:'Спальня',main:'bed',other:'closet',toy:'bear',action:'Уложить спать',extra:'Открыть шкаф',prop:'Обнять мишку',wall:'#ffb2bd'},
  {title:'Чайная',main:'table',other:'seat',toy:'teapot',action:'Накрыть на стол',extra:'Сесть на стул',prop:'Налить чай',wall:'#9fddc1'},
  {title:'Музыкальная гостиная',main:'piano',other:'sofa',toy:'pony',action:'Сыграть на рояле',extra:'Сесть на диван',prop:'Покататься',wall:'#c0b1fa'},
  {title:'Библиотека',main:'books',other:'drawers',toy:'train',action:'Листать книгу',extra:'Открыть ящик',prop:'Запустить паровозик',wall:'#9ddcec'},
];
const prop=(id:string)=>`/assets/palace/${id}.webp`;
const friend=(i:number)=>'/assets/princess/helpers/'+(i?'slonya':'zuba')+'.webp';
const flower='/assets/items/accessories/flower_sticker.webp';
const accessory='/assets/items/accessories/butterfly_blue.webp';
export function RoomTabs({page,change}:{page:number;change:(n:number)=>void}){
  return <nav className="palace-tabs" aria-label="Комнаты">
    {['Тронный зал',...wing.map(r=>r.title)].map((t,i)=><button key={i} aria-label={t} aria-pressed={i===page} onClick={()=>change(i)}>
      <img src={i?art(wing[i-1].main):'/assets/items/accessories/crown.webp'} alt=""/>
    </button>)}
  </nav>;
}

const defaults={door:false,curtain:false,window:false,lamp:true,night:false,visitor:0,inside:false,drawer:false,tea:false,cups:0};
type Scene=typeof defaults;
function read(key:string):Scene{
  try{return {...defaults,...JSON.parse(localStorage.getItem(key)??'{}')}}catch{return defaults}
}
type Target='main'|'other'|'toy'|'girl'|'visitor';
type Point={x:number;y:number};
type Drag=Point & {target:Target;pointer:number;dx:number;dy:number};
type Props={page:number;guest:number;sound:boolean;change:(n:number)=>void;build:()=>void};
export function PalaceWing({page,guest,sound,change,build}:Props){
  const cfg=wing[page-1];
  const key='anna.palace.v1.'+page;
  const [s,update]=useState(()=>read(key));
  const [paint]=useState(finishes);
  const [outfits,redress]=useState(readOutfits);
  const [pose,setPose]=useState<'stand'|'sleep'|'sit'|'ride'|'hug'>('stand');
  const [book,turn]=useState(-1);
  const [note,light]=useState<number|null>(null);
  const [effect,show]=useState('');
  const [position,positionGirl]=useState({x:52,y:81});
  const [drag,move]=useState<Drag|null>(null);
  const stage=useRef<HTMLDivElement>(null);
  const stop=useRef(()=>{});
  const timer=useRef(0);
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(s))}catch{/* optional */}},[s,key]);
  useEffect(()=>()=>{clearTimeout(timer.current);stop.current()},[]);
  useMusicBreak(note!==null);
  function patch(data:Partial<Scene>){update(old=>({...old,...data}));soundEngine.playClack(sound,2)}
  function effectFor(id:string){
    clearTimeout(timer.current);show(id);timer.current=window.setTimeout(()=>show(''),1800);
  }
  function sit(){
    setPose(pose==='sit'?'stand':'sit');
    soundEngine.playGamePop(sound,5);
  }
  function music(){
    stop.current();
    if(note!==null){light(null);return}
    if(sound)stop.current=playParade(readSong(),light,()=>light(null));
    else effectFor('dance');
  }
  function useItem(t:Target){
    if(t==='girl'){
      if(pose!=='stand')setPose('stand');
      else effectFor('dance');
      soundEngine.playStickerChime(sound);return;
    }
    if(t==='visitor'){
      if(!s.inside)patch({inside:true});
      else if(s.door)patch({inside:false,visitor:1-s.visitor});
      else {effectFor('wave');soundEngine.playGamePop(sound,6)}
      return;
    }
    if(t==='main'){
      if(page===1){
        const sleep=pose!=='sleep';
        setPose(sleep?'sleep':'stand');
        if(sleep)patch({night:true,lamp:false,curtain:true});
        else patch({lamp:true,curtain:false,night:false});
      }
      if(page===2)patch({tea:!s.tea,cups:0});
      if(page===3)music();
      if(page===4){turn(0);soundEngine.playGameFlip(sound)}
    }
    if(t==='other'){
      if(page===1||page===4)patch({drawer:!s.drawer});
      else sit();
    }
    if(t==='toy'){
      if(page===1)setPose(pose==='hug'?'stand':'hug');
      if(page===2){
        patch({tea:true,cups:s.cups%2+1});effectFor('pour');
        soundEngine.playWaterRinse(sound);return;
      }
      if(page===3)setPose(pose==='ride'?'stand':'ride');
      if(page===4)effectFor('train');
      soundEngine.playGamePop(sound,6);
    }
  }
  const moving=(target:Target)=>drag?.target===target&&Math.hypot(drag.dx,drag.dy)>7;
  function grab(target:Target){
    return {
      'data-object':target,
      onPointerDown(e:React.PointerEvent<HTMLButtonElement>){
        if(!e.isPrimary||e.button!==0||drag)return;
        stage.current?.setPointerCapture(e.pointerId);
        move({target,pointer:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0});
      },
      onClick(e:React.MouseEvent){if(e.detail===0)useItem(target)},
      style:moving(target)?{transform:`translate(${drag!.dx}px,${drag!.dy}px)`,zIndex:12,pointerEvents:'none' as const}:undefined,
    };
  }
  function end(e:React.PointerEvent){
    if(!drag||drag.pointer!==e.pointerId)return;
    move(null);
    const t=drag.target;
    if(!moving(t))return useItem(t);
    const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-object]')?.dataset.object as Target|undefined;
    if(hit&&hit!==t){
      if(t==='girl'&&hit==='visitor'||t==='visitor'&&hit==='girl'){
        patch({inside:true});effectFor('dance');sparkleBurst(e.clientX,e.clientY);return;
      }
      useItem(t==='girl'?hit:t);
    }else if(t==='girl'){
      const r=stage.current!.getBoundingClientRect();
      positionGirl({x:Math.min(89,Math.max(11,(e.clientX-r.left)/r.width*100)),y:Math.min(91,Math.max(57,(e.clientY-r.top)/r.height*100+11))});
      setPose('stand');soundEngine.playTapPop(sound,2);
    }else if(t==='visitor')patch({inside:true});
    else if(t==='toy')useItem('toy');
  }
  const next=()=>{change((guest+1)%4);soundEngine.playGameFlip(sound)};
  const princess=<PrincessDoll id={guest} outfit={outfits[guest]}/>;
  const dressed=(id:string)=>({filter:'hue-rotate('+(paint[id]??0)+'deg)'});
  return <div ref={stage} className="wing" data-room={page} data-night={s.night} data-lamp={s.lamp} data-curtain={s.curtain}
    style={{'--wall':cfg.wall} as React.CSSProperties}
    onPointerMove={e=>{if(drag?.pointer===e.pointerId)move({...drag,dx:e.clientX-drag.x,dy:e.clientY-drag.y})}}
    onPointerUp={end} onPointerCancel={()=>move(null)} onLostPointerCapture={()=>move(null)}>
    <div className="wing-floor"/>
    <button className="wing-rug" aria-label="Танцевать" onClick={e=>{
      setPose('stand');effectFor('dance');sparkleBurst(e.clientX,e.clientY);soundEngine.playStickerChime(sound);
    }}><img alt="" src={prop('rug')}/></button>
    <div className="wing-sky" data-open={s.window}>
      <button className="wing-window" aria-label="Окно" aria-pressed={s.window} onClick={()=>{patch({window:!s.window});if(!s.window)effectFor('fly')}}>
        <i/><i/>
      </button>
      <button className="wing-curtains" aria-label="Шторы" aria-pressed={s.curtain} onClick={()=>patch({curtain:!s.curtain})}>
        <i/><i/><img alt="" src={prop('curtains')}/>
      </button>
    </div>
    <button className="wing-door" aria-label="Дверь" aria-pressed={s.door} onClick={()=>patch({door:!s.door})}>
      <i/><img alt="" src={prop('door')}/>
    </button>
    <button className="wing-lamp" aria-label="Лампа" aria-pressed={s.lamp} onClick={()=>patch({lamp:!s.lamp})}><img alt="" src={prop('lamp')}/></button>
    <button className="wing-sun" aria-label="День и ночь" aria-pressed={s.night} onClick={()=>patch({night:!s.night})}>
      {s.night?<Sun/>:<Moon/>}
    </button>
    <button className="wing-next" aria-label="Позвать другую принцессу" onClick={next}><Face id={(guest+1)%4}/></button>
    <button className="wing-build" aria-label="Собрать мебель" onClick={build}><img alt="" src={toolArt('toolbox')}/></button>
    <button className="wing-main" data-object="main" aria-label={cfg.action} onClick={()=>useItem('main')}>
      <img alt="" src={art(cfg.main)} style={dressed(cfg.main)}/>
      {pose==='sleep'&&<><span className="wing-pillow"><Face id={guest}/></span><i className="wing-sleep">Z z z</i></>}
      {s.tea&&<span className="wing-tea">{[1,2].map(n=><i key={n} data-full={s.cups>=n} onClick={e=>{
        if(s.cups<n)return;e.stopPropagation();patch({cups:s.cups-1});soundEngine.playSlurp(sound);effectFor('sip');
      }}/>)}</span>}
      {note!==null&&<Music2 key={note} className="wing-notes" style={{left:10+note*10+'%'}}/>}
    </button>
    <button className="wing-other" data-object="other" data-open={s.drawer} aria-label={cfg.extra} onClick={()=>useItem('other')}>
      <img alt="" src={art(cfg.other)} style={dressed(cfg.other)}/>
      {s.drawer&&<span className="wing-inside"/>}
      {pose==='sit'&&<span className="wing-seat">{princess}</span>}
    </button>
    {s.drawer&&<button className="wing-surprise" aria-label={page===1?'Сменить наряд':'Сюрприз'} onClick={()=>{
      if(page===1){
        redress(all=>all.map((o,i)=>guest===i?tryOn(o,'dress',(o.dress+1)%6):o));
        setPose('stand');effectFor('dance');
      }else effectFor('fly');
      soundEngine.playStickerChime(sound);
    }}><img alt="" src={page===1?'/assets/items/accessories/crown.webp':art('gift')}/></button>}
    {pose!=='sleep'&&pose!=='sit'&&<div className="wing-position" style={{left:position.x+'%',top:position.y+'%'}}>
      <button aria-label={princesses[guest]} className="wing-girl" {...grab('girl')}>
        <span data-dance={effect==='dance'||note!==null} data-pose={pose}>{princess}
          {(pose==='hug'||pose==='ride')&&<img src={art(cfg.toy)} alt=""/>}
          {effect==='sip'&&<img src="/assets/items/accessories/heart_sticker.webp" alt=""/>}
        </span>
      </button>
    </div>}
    {(s.door||s.inside)&&<button aria-label={s.visitor?'Слоня':'Зуба'} className="wing-visitor" data-in={s.inside} {...grab('visitor')}>
      <img src={friend(s.visitor)} alt="" data-dance={effect==='wave'||effect==='dance'||note!==null}/>
    </button>}
    {pose!=='hug'&&pose!=='ride'&&<button className="wing-toy" aria-label={cfg.prop} data-effect={effect} {...grab('toy')}><img alt="" src={art(cfg.toy)}/></button>}
    {(effect==='fly'||(s.window&&!s.curtain))&&<button className="wing-fly" aria-label="Бабочка" onClick={e=>{
      sparkleBurst(e.clientX,e.clientY);effectFor('bloom');soundEngine.playStickerChime(sound);
    }}><img alt="" src={accessory}/></button>}
    {effect==='bloom'&&<div className="royal-rain">{Array.from({length:10},(_,i)=><img key={i} src={flower} alt="" style={{left:i*10+'%',animationDelay:i*.055+'s'}}/>)}</div>}
    {book>=0&&<div className="wing-book">
      <button aria-label="Следующая картинка" onClick={()=>{turn((book+1)%scenes.length);soundEngine.playGameFlip(sound)}}>
        <img key={book} alt="" src={scenes[book].src}/><ChevronRight/>
      </button>
      <button aria-label="Закрыть книгу" onClick={()=>turn(-1)}><X/></button>
    </div>}
  </div>;
}
