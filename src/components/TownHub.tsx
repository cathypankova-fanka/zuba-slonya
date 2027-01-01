import { previewStyle } from './preview';
import React,{useEffect,useRef,useState} from 'react';
import { getActiveHelper } from "../utils/activeHelper";
import {RefreshCw,ArrowLeft,ChevronLeft,ChevronRight,Crown,Heart,Map as MapIcon,Star,Users,BookHeart} from 'lucide-react';
import { MAP_MARKERS } from '../data/mapLayout';
import type { AllGameMode } from '../data/kitchenData';
import { CHARACTERS } from '../data/characters';
import { useCachedTv,useOnline } from '../utils/tvCache';
import { hasSticker,wishes } from '../utils/wishes';
import { HeroPicker } from './HeroPicker';
import { MapHub } from './MapHub';
import { Dress, PrincessDoll } from './PrincessDoll';
import { playVoice } from '../utils/voice';
import { TownWalk } from './TownWalk';
import './town.css';
import { HomeLink } from '../home/Parcels';
import { FirPreview } from '../fir/Fir';
import { TownMusic } from './TownMusic';

type Place = AllGameMode|'castle';
const places:{title:string;items:Place[]}[]=[
  {title:'Кафе Анны',items:['pizza','cake','icecream','pancakes','cookies','fruitart','milkshake','drinks','skewers','burger','pasta','soup','sandwich','popcorn','picnic']},
  {title:'Замок принцесс',items:['fir','castle','wardrobe','lift','makeup','birthday','weather']},
  {title:'Мастерская',items:['face','coloring','tshirt','assembly','music','tools','fruitart','letters','numbers','emotions','simon']},
  {title:'Дом и сад',items:['house','wash','doctor','feed','bedtime','garden','laundry','phone','tv','rain']},
  {title:'Путешествия и магазины',items:['train','delivery','shoplist','shopheroes','shadow','coins','fishing','picnic']},
  {title:'Парк игр',items:['puzzle','memory','bubbles','popit','marble','dice','bigsmall','domino','straws','simon']},
];
function Preview({mode}:{mode:Place}){
  if(mode==='fir')return <FirPreview/>;
  if(mode==='tools'||mode==='assembly')return <span className="work-cover" data-set={mode}>
    <img alt="" src={CHARACTERS.find(c=>c.id==='baby')?.imageSrc}/>
    <img alt="" src={mode==='assembly'?'/assets/nest/bed.webp':'/assets/workshop/drill.webp'}/>
    <img alt="" src={mode==='assembly'?'/assets/nest/seat.webp':'/assets/workshop/hammer.webp'}/>
  </span>;
  if(mode==='house')return <span className="nest-cover"><img alt="" src="/assets/nest/house.webp"/><img alt="" src="/assets/nest/gift.webp"/></span>;
  if(mode==='face')return <span className="town-preview mask-cover"/>;
  if(mode==='makeup')return <span className="town-preview makeup-cover">
    <PrincessDoll id={0} closeup outfit={{dress:0,jewel:3,shoes:0}}/>
  </span>;
  const style=previewStyle(mode);
  return style?<span className="town-preview" style={style}/>:<GameIcon mode={mode}/>;
}
const defaultPins:Place[]=['lift','pizza','fruitart','wardrobe','icecream'];
const pinKey='anna.town.pins.v1';
const marker=(mode:Place)=>MAP_MARKERS.find(m=>m.mode===mode);
const title=(mode:Place)=>mode==='makeup'?'Макияж принцесс':marker(mode)?.aria??'Комната принцесс';
function readPins():Place[]{
  try{
    const ids=JSON.parse(localStorage.getItem(pinKey)??'null');
    if(Array.isArray(ids))return ids.filter(id=>id==='castle'||id==='makeup'||marker(id)).slice(0,5);
  }catch{/* use defaults */}
  return defaultPins;
}
function Building({id}:{id:number}){
  return <span className="town-building" style={{backgroundPosition:(id%3)*50+'% '+(id<3?'0%':'100%')}}/>;
}
export function GameIcon({mode}:{mode:Place}){
  if(mode==='fir'||mode==='assembly'||mode==='tools')return <Preview mode={mode}/>;
  if(mode==='castle') return <Building id={1}/>;
  if(mode==='wardrobe')return <span className="block h-full p-[8%] bg-rose-100"><Dress id={0}/></span>;
  return <img alt="" draggable={false} src={`/assets/princess/markers/${marker(mode)?.img}.webp`}/>;
}
export function StickerFlash(){
  const [stamp,setStamp]=useState<{id:string;mode:AllGameMode}|null>(null);
  useEffect(()=>{
    let timer:number;
    const onEarn=(e:Event)=>{
      setStamp((e as CustomEvent).detail);
      clearTimeout(timer);
      timer=window.setTimeout(()=>setStamp(null),2300);
    };
    window.addEventListener('anna-sticker',onEarn);
    return ()=>{clearTimeout(timer);window.removeEventListener('anna-sticker',onEarn)};
  },[]);
  return stamp?<div className="town-stamp" role="status" aria-label="Новая наклейка">
    <img alt="" src={CHARACTERS.find(c=>c.id===stamp.id)?.imageSrc}/><Star fill="#ffd532"/><span><GameIcon mode={stamp.mode}/></span>
  </div>:null;
}
export type TownPage={area:number|'town'|'album'|'map';page:number};
const home:TownPage={area:'town',page:0};
type Props=React.ComponentProps<typeof MapHub>&{changeHelper:()=>void;choosingHelper:boolean;view:TownPage;go:(view:TownPage)=>void};
export function TownHub({view,go,changeHelper,choosingHelper,...props}:Props){
  const {characters,selectedCharacterId,onSelectCharacter,onStartMode,onCastle,onTap,voiceEnabled=true}=props;
  const {area,page}=view;
  const online=useOnline(),cache=useCachedTv();
  const [picking,setPicking]=useState(false);
  const [pins,setPins]=useState(readPins);
  const swiped=useRef(false);
  const down=useRef<{x:number;y:number}|null>(null);
  const guest=characters.find(c=>c.id===selectedCharacterId)??characters[0];
  const visible=(id:Place)=>id!=='tv'||online||!!cache?.size;
  const list=typeof area==='number'?places[area].items.filter(visible):[];
  const pageSize=list.length===7?7:6;
  const pages=Math.ceil(list.length/pageSize);
  const active=Math.min(page,Math.max(0,pages-1));
  const move=(next:TownPage)=>{onTap?.(3);go(next)};
  const open=(id:Place)=>id==='castle'?onCastle():onStartMode(id);
  const flip=(n:number)=>{if(pages>1)move({area,page:(active+pages+n)%pages})};
  const pin=(mode:Place)=>{
    const next=pins.includes(mode)?pins.filter(x=>x!==mode):[mode,...pins].slice(0,5);
    setPins(next);onTap?.(6);
    try{localStorage.setItem(pinKey,JSON.stringify(next))}catch{/* session only */}
  };
  const goals=wishes(guest.id);
  const complete=goals.every(id=>hasSticker(guest.id,id));
  const back=<button className="town-round town-back" aria-label="В городок" onClick={()=>move(home)}><ArrowLeft/></button>;
  if(area==='map')return <><MapHub {...props}/>{back}</>;
  return <main className="town" aria-label="Городок Анны">
    {area!=='town'&&back}
    <div className={area==='town'?'town-tools':'contents'}>
      <HomeLink town={area==='town'} open={()=>open('house')}/>
      {area==='town'&&<>
        <button className="town-round town-map" aria-label="Большая карта" onClick={()=>move({area:'map',page:0})}><MapIcon/></button>
        <button className="town-helper" aria-label="Сменить помощника" onClick={changeHelper}>
          <img src={`/assets/princess/helpers/${getActiveHelper()}.webp`} alt=""/><RefreshCw/>
        </button>
        <TownMusic/>
        <button className="town-invite" aria-label="Выбрать гостя" onClick={()=>setPicking(true)}><Users/></button>
      </>}
      {area!=='album'&&<button className="town-buddy" aria-label={'Желания гостя '+guest.name} onClick={()=>move({area:'album',page:0})}>
        <img src={guest.imageSrc} alt=""/><BookHeart fill="#ff7197" color="white"/>
        {complete&&<Crown className="town-crown" fill="#ffcb29"/>}
      </button>}
    </div>
    {area==='town'&&<>
      <section className="town-streets">
        {places.map(({title},i)=><button key={title} aria-label={title} onClick={()=>move({area:i,page:0})}>
          <Building id={i}/>
        </button>)}
      </section>
      <TownWalk key={guest.id} people={characters} companion={guest} paused={picking||choosingHelper}
        sound={voiceEnabled} onTap={()=>onTap?.(4)} icon={GameIcon} title={title}
        onPlay={(friend,mode)=>{onSelectCharacter(friend);onStartMode(mode)}}/>
      <nav className="town-pins" aria-label="Любимые игры">
        <Heart fill="#ff507b" color="white"/>
        {pins.filter(visible).map(id=><button key={id} className="town-game" aria-label={title(id)} onClick={()=>open(id)}><Preview mode={id}/></button>)}
        {!pins.filter(visible).length&&<button className="town-round" aria-label="Вернуть любимые игры" onClick={()=>{setPins(defaultPins);try{localStorage.removeItem(pinKey)}catch{}}}>+</button>}
      </nav>
    </>}
    {typeof area==='number'&&<section className="town-room" aria-label={places[area].title}
      onClickCapture={e=>{if(swiped.current&&e.detail){e.stopPropagation();swiped.current=false}}}
      onPointerDown={e=>{swiped.current=false;down.current={x:e.clientX,y:e.clientY}}}
      onPointerCancel={()=>down.current=null}
      onPointerUp={e=>{
        if(!down.current)return;
        const dx=e.clientX-down.current.x,dy=e.clientY-down.current.y;
        down.current=null;
        if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)){swiped.current=true;flip(dx<0?1:-1)}
      }}>
      <Building id={area}/>
      <div className="town-grid" data-count={pageSize} key={active}>
        {list.slice(active*pageSize,(active+1)*pageSize).map(id=><div key={id} className="town-tile">
          <button className="town-game" aria-label={title(id)} onClick={()=>open(id)}><Preview mode={id}/></button>
          <button className="town-like" aria-label={'Любимое — '+title(id)} aria-pressed={pins.includes(id)} onClick={()=>pin(id)}>
            <Heart fill={pins.includes(id)?'#ff4275':'#e3cfb6'}/>
          </button>
        </div>)}
      </div>
      {pages>1&&<div className="town-turn">
        <button className="town-round" aria-label="Назад" onClick={()=>flip(-1)}><ChevronLeft/></button>
        {Array.from({length:pages},(_,i)=><button key={i} aria-label={'Страница '+(i+1)} aria-current={active===i} onClick={()=>move({area,page:i})}/>)}
        <button className="town-round" aria-label="Дальше" onClick={()=>flip(1)}><ChevronRight/></button>
      </div>}
    </section>}
    {area==='album'&&<section className="town-album">
      <button className="town-portrait" aria-label="Сменить героя" onClick={()=>setPicking(true)}>
        <img src={guest.imageSrc} alt={guest.name}/><Users/>{complete&&<Crown className="town-crown" fill="#ffcb29"/>}
      </button>
      <div className="town-wishes">
        {goals.map(mode=><button key={mode} className="town-wish" aria-label={title(mode)} onClick={()=>open(mode)}>
          <span className="town-game"><Preview mode={mode}/></span>
          <Star aria-label={hasSticker(guest.id,mode)?'Получено':'Желание'} fill={hasSticker(guest.id,mode)?'#ffcb29':'#c6b6bf'}/>
        </button>)}
      </div>
    </section>}
    {picking&&<div className="town-picker" onClick={()=>setPicking(false)}>
      <HeroPicker characters={characters} selectedId={guest.id} onPick={c=>{onSelectCharacter(c);playVoice('hero_'+c.id,voiceEnabled,undefined,'replace');setPicking(false);go({area:'album',page:0})}}/>
    </div>}
  </main>;
}
