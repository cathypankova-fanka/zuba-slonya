import React,{useEffect,useRef,useState} from 'react';
import {Play,Armchair,ArrowDownToLine,Blocks,Brush,Check,ChevronRight,CloudOff,Heart,Image as Picture,Moon,Palette,Puzzle,Star,Sun,Undo2,Users,Utensils} from 'lucide-react';
import { CHARACTERS, type CharacterItem } from '../data/characters';
import { puzzleBook } from '../data/puzzles';
import type { AllGameMode } from '../data/kitchenData';
import { soundEngine as sound } from '../utils/soundEngine';
import { playVoice } from '../utils/voice';
import { Doll } from '../components/TownWalk';
import { previewStyle } from '../components/preview';
import { MAP_MARKERS } from '../data/mapLayout';
import { HouseMission } from '../components/HouseMission';
import { sparkleBurst } from '../components/CookKit';
import { Framed,usePictures } from '../utils/pictures';
import { art,byId,catalog,guestId,isSaved,pageOf,rooms,saveLayout,useHome,type Group,type Layout,type Spot } from './collection';
import { Parcels } from './Parcels';
import './home.css';

type Tab=Group|'decor';
type Props={character:CharacterItem;soundEnabled:boolean;play:(mode:AllGameMode)=>void;openPictures?:boolean};
type Grip={id:string;pointer:number;sx:number;sy:number;offsetX:number;offsetY:number;shelf:boolean;moved:boolean;scroll:number;sliding:boolean};
const tabs=[
  ['furniture','Мебель',Armchair],['toys','Игрушки',Blocks],['food','Угощения',Utensils],
  ['friends','Пригласить друзей',Users],['pictures','Картины Анны',Picture],['decor','Обои и свет',Palette],
] as const;
// Keep placing and playing with a toy separate. The preview only appears on selection.
const activities:Partial<Record<string,AllGameMode>>={
  train:'train',piano:'music',fish:'fishing',bear:'doctor',balloon:'bubbles',
  oven:'pizza',mixer:'milkshake',fridge:'fruitart',tea:'cake',closet:'wardrobe',
  clock:'numbers',rainbow:'coloring',books:'puzzle',bed:'bedtime',plant:'garden',
};
const paint=['#ffc5a0','#ccafff','#88ddff','#b3f690','#ffaccf','#ffe676'];
const hues=[0,-95,182,98,-35,26];
const people=new Map(CHARACTERS.map(c=>[guestId(c.id),c] as const));
const roomIcons=['sofa','bed','tea'];
const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));
const isSnack=(id:string)=>byId.get(id)?.group==='food' && id!=='mixer';
const isWall=(id:string)=>!!pageOf(id)||['clock','rainbow','balloon','hot_air_balloon'].includes(id);
function autoPosition(id:string,spots:Spot[]){
  if(pageOf(id)){
    // Pictures share the wall on both sides of the window and only avoid one another.
    const hung=spots.filter(s=>s.id!==id&&isWall(s.id));
    const gap=(p:Spot)=>Math.min(99,...hung.map(s=>Math.hypot(s.x-p.x,(s.y-p.y)*.6)));
    const free=[42,62].flatMap(y=>[11,89,23.5,76.5].map(x=>({x,y,id})));
    return free.find(p=>gap(p)>11)??free.sort((a,b)=>gap(b)-gap(a))[0];
  }
  const wall=isWall(id);
  const candidates=(wall?[32,42]:[91,70,80]).flatMap(y=>
    [50,24,76,12,88,37,63].map(x=>({x,y,id})));
  const distance=(p:Spot)=>Math.min(...spots.filter(s=>s.id!==id&&s.id!=='sun').map(s=>Math.hypot(s.x-p.x,(s.y-p.y)*1.25)-byId.get(s.id)!.size*.33));
  return candidates.sort((a,b)=>distance(b)-distance(a))[0];
}
function Piece({id}:{id:string}){
  const person=people.get(id);
  if(pageOf(id))return <Framed page={pageOf(id)}/>;
  return person?<Doll person={person}/>:<img src={byId.get(id)!.src} alt="" draggable={false}/>;
}

export function AnnaHome({character,soundEnabled:audio,play,openPictures}:Props){
  const home=useHome();
  const pictures=usePictures();
  const room=home.rooms[home.room];
  const [classic,setClassic]=useState(false);
  const [parcels,setParcels]=useState(false);
  const [tab,setTab]=useState<Tab>(openPictures?'pictures':'furniture');
  const wall=art(home.room===2?'kitchen':'lounge');
  const [ready,setReady]=useState('');
  const [history,setHistory]=useState<Layout[]>([]);
  const [selected,select]=useState('');
  const [drag,setDrag]=useState<Spot|null>(null);
  const [effect,setEffect]=useState<{id:string;key:number;icon?:string}|null>(null);
  const timer=useRef<number>(0);
  const grip=useRef<Grip|null>(null);
  const stage=useRef<HTMLDivElement>(null);
  const tray=useRef<HTMLDivElement>(null);
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  const visible=catalog.filter(i=>i.group===tab&&(tab==='friends'||(tab==='pictures'?pictures.has(pageOf(i.id)):home.owned.includes(i.id))));
  if(tab==='pictures'){
    const puzzles=puzzleBook().album.map(page=>byId.get('art-'+page)!);
    if(openPictures)visible.unshift(...puzzles);
    else visible.push(...puzzles);
  }
  const soundPop=()=>sound.playTapPop(audio,4);
  const cancel=()=>{grip.current=null;setDrag(null)};
  function commit(next:Layout['rooms']){
    setHistory(h=>[...h.slice(-19),{room:home.room,rooms:home.rooms}]);
    saveLayout({room:home.room,rooms:next});
  }
  function decorate(patch:Partial<typeof room>){
    commit(home.rooms.map((r,i)=>i===home.room?{...r,...patch}:r));
    soundPop();
  }
  function putAway(id:string){
    decorate({spots:room.spots.filter(s=>s.id!==id)});
    select('');setEffect(null);
  }
  function react(id:string,icon?:string){
    clearTimeout(timer.current);
    setEffect({id,key:performance.now(),icon});
    timer.current=window.setTimeout(()=>setEffect(null),1550);
  }
  function interact(id:string){
    const who=people.get(id);
    select(id);
    if(who){
      playVoice('hero_'+who.id,audio,undefined,'replace');
      react(id,'heart');soundPop();return;
    }
    const group:Partial<Record<string,Tab>>={fridge:'food',oven:'food',mixer:'food',closet:'toys',drawers:'toys',books:'friends'};
    const panel=group[id];
    if(panel){setTab(panel);tray.current?.scrollTo(0,0)}
    if(id==='moon'||id==='bed')decorate({night:!room.night});
    if(id==='drum')sound.playDrum(audio,'tom');
    else if(id==='piano'||id==='guitar')sound.playXylo(audio,[392,440,523,659][Math.floor(Math.random()*4)]);
    else if(id==='oven')sound.playOvenDing(audio);
    else if(id==='fish'||id==='candy')sound.playBubblePop(audio);
    else sound.playGamePop(audio,Math.floor(Math.random()*6));
    const surprises:Record<string,string>={fridge:'apple',oven:'pizza',mixer:'cake',closet:'bear',drawers:'duckling',books:'friend-baby',tv:'friend-baby',bed:'moon',tea:'teapot',candy:'cookie_heart'};
    react(id,surprises[id]??'heart');
  }
  function place(id:string,point=autoPosition(id,room.spots)){
    const size=byId.get(id)!.size;
    const margin=size*.56; // Leave room for the larger portrait scale.
    const spot={id,x:clamp(point.x,margin,100-margin),y:clamp(point.y,isWall(id)?30:48,pageOf(id)?62:97)};
    // A toy belongs to only one room. Moving it never consumes a gift.
    commit(home.rooms.map((r,i)=>{
      const spots=r.spots.filter(s=>s.id!==id);
      if(i===home.room)spots.push(spot);
      return {...r,spots};
    }));
    select(id);
    sound.playCakePlace(audio);
    if(people.has(id))react(id,'heart');
  }
  function point(g:Grip,x:number,y:number):Spot{
    const b=stage.current!.getBoundingClientRect();
    return {id:g.id,x:100*(x-b.left)/b.width+g.offsetX,y:100*(y-b.top)/b.height+g.offsetY};
  }
  function begin(e:React.PointerEvent<HTMLButtonElement>,id:string,spot?:Spot){
    if(!e.isPrimary||e.button!==0||grip.current)return;
    const b=stage.current!.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    grip.current={id,pointer:e.pointerId,sx:e.clientX,sy:e.clientY,shelf:!spot,moved:false,
      scroll:tray.current?.scrollLeft??0,sliding:false,
      offsetX:spot?spot.x-100*(e.clientX-b.left)/b.width:0,
      offsetY:spot?spot.y-100*(e.clientY-b.top)/b.height:0};
  }
  function move(e:React.PointerEvent){
    const g=grip.current;
    if(!g||g.pointer!==e.pointerId)return;
    const dx=e.clientX-g.sx,dy=e.clientY-g.sy;
    if(!g.moved&&Math.hypot(dx,dy)<9)return;
    // Keep hold of the item on diagonal swipes, even after starting a scroll.
    if(g.shelf&&!g.moved)g.sliding=Math.abs(dx)>Math.abs(dy)*1.3;
    g.moved=true;
    if(g.sliding&&tray.current){
      if(dy>-24){
        tray.current.scrollLeft=g.scroll-dx;
        return;
      }
      g.sliding=false;
      tray.current.scrollLeft=g.scroll;
    }
    setDrag(point(g,e.clientX,e.clientY));
  }
  function fromTray(id:string){
    if(room.spots.some(s=>s.id===id))putAway(id);
    else place(id);
  }
  function end(e:React.PointerEvent){
    const g=grip.current;
    if(!g||g.pointer!==e.pointerId)return;
    cancel();
    if(!g.moved&&Math.hypot(e.clientX-g.sx,e.clientY-g.sy)<12){
      if(g.shelf)fromTray(g.id);else interact(g.id);
      return;
    }
    const b=stage.current!.getBoundingClientRect();
    if(g.sliding&&e.clientY>=b.bottom)return;
    if(e.clientY>b.bottom){
      if(!g.shelf)putAway(g.id);
      return;
    }
    if(e.clientY<b.top+.17*b.height)return;
    const drop=point(g,e.clientX,e.clientY);
    const guest=room.spots.find(s=>people.has(s.id)&&Math.abs(s.x-drop.x)<12&&Math.abs(s.y-10-drop.y)<17);
    if(guest&&isSnack(g.id)){
      sound.playGameChomp(audio);react(guest.id,'heart');sparkleBurst(e.clientX,e.clientY,12);
      return;
    }
    place(g.id,drop);
  }
  const bind=(id:string,spot?:Spot)=>({
    onPointerDown:(e:React.PointerEvent<HTMLButtonElement>)=>begin(e,id,spot),
    onPointerMove:move,onPointerUp:end,
    onLostPointerCapture:(e:React.PointerEvent)=>{if(grip.current?.pointer===e.pointerId)cancel()},
    onClick:(e:React.MouseEvent)=>{if(e.detail===0){if(spot)interact(id);else fromTray(id)}}
  });
  const pieceStyle=(spot:Spot):React.CSSProperties=>{
    const item=byId.get(spot.id)!;
    return {
      left:spot.x+'%',top:spot.y+'%',
      '--size':`calc(var(--unit) * ${item.size})`,
      '--coat':['#eb578e','#58a1f7','#9964eb','#24b88a'][spot.id.length%4],
      zIndex:spot.id==='sun'||pageOf(spot.id)?1:Math.round(spot.y)+(item.group==='furniture'?0:item.group==='friends'?16:25)
    } as React.CSSProperties;
  };
  const activity=activities[selected];
  if(classic)return <HouseMission character={character} soundEnabled={audio}/>;
  return <main className="anna-home" aria-label="Домик Анны" data-night={room.night}>
    <div className="nest-stage" ref={stage} aria-label={rooms[home.room]}
      onClick={e=>{
        if(e.target!==e.currentTarget||!selected||!stage.current)return;
        const b=stage.current.getBoundingClientRect();
        place(selected,{id:selected,x:100*(e.clientX-b.left)/b.width,y:100*(e.clientY-b.top)/b.height});
        select('');
      }}>
      <img className="nest-wall" src={wall} alt="" draggable={false} fetchPriority="high"
        onLoad={()=>setReady(wall)} onError={()=>setReady(wall)} style={{filter:'hue-rotate('+hues[room.paint]+'deg)'}}/>
      {ready!==wall&&<div className="nest-loading" role="status" aria-label="Открываем домик"><img src={art('house')} alt=""/></div>}
      {room.night&&<div className="nest-stars">{Array.from({length:14},(_,i)=>
        <Star key={i} style={{left:4+i*7+'%',top:19+(i*17)%27+'%',animationDelay:-i*.4+'s'}} fill="currentColor"/>)}</div>}
      {room.spots.map(s=>{
        const item=byId.get(s.id)!;
        const active=effect?.id===s.id;
        return <button key={s.id} aria-label={item.name} data-object={s.id} className="nest-object"
          aria-pressed={selected===s.id} style={pieceStyle(s)} data-moving={drag?.id===s.id}
          data-kind={item.group} {...bind(s.id,s)}>
          <span key={active?effect.key:0} className="nest-figure" data-play={active}><Piece id={s.id}/></span>
          {active&&<span className="nest-reaction" key={'reaction-'+effect.key}>
            {effect.icon==='heart'?<Heart fill="#ff4576" color="white"/>:<img src={byId.get(effect.icon!)?.src} alt=""/>}
          </span>}
        </button>
      })}
      {drag&&<div aria-hidden className="nest-object nest-carry" data-kind={byId.get(drag.id)?.group} style={pieceStyle(drag)}>
        <span className="nest-figure"><Piece id={drag.id}/></span>
      </div>}
      <nav className="nest-nav" aria-label="Комнаты">
        <button className="nest-btn" disabled={!history.length} aria-label="Отменить" onClick={()=>{
          saveLayout(history[history.length-1]);setHistory(history.slice(0,-1));select('');setEffect(null);soundPop()
        }}><Undo2/></button>
        <div className="nest-tabs">
          {rooms.map((name,i)=><button key={i} aria-label={name} aria-pressed={home.room===i}
            onClick={()=>{cancel();select('');setEffect(null);saveLayout({room:i,rooms:home.rooms});soundPop()}}>
            <img src={art(roomIcons[i])} alt=""/>
          </button>)}
        </div>
        <button className="nest-btn nest-time" aria-label={room.night?'Включить свет':'Выключить свет'} onClick={()=>decorate({night:!room.night})}>
          {room.night?<Sun/>:<Moon/>}
        </button>
        <button className="nest-box" aria-label="Подарки" data-pending={home.gifts.length>0} onClick={()=>{setParcels(true);soundPop()}}>
          <img alt="" src={art('gift')}/>{home.gifts.length>0&&<b>{home.gifts.length}</b>}
        </button>
      </nav>
      {selected&&<button className="nest-btn nest-store" aria-label="Убрать на полку" onClick={()=>putAway(selected)}><ArrowDownToLine/></button>}
      {activity&&!drag&&<button key={activity} className="nest-play" aria-label={'Играть — '+MAP_MARKERS.find(m=>m.mode===activity)?.aria}
        onClick={()=>play(activity)}>
        <span style={previewStyle(activity)}/>
        {activity==='train'?<img src="/assets/rail/ticket.webp" alt=""/>:<Play fill="currentColor"/>}
      </button>}
      {!isSaved()&&<CloudOff className="nest-off" aria-label="Изменения только до закрытия страницы"/>}
    </div>
    <aside className="nest-dock">
      <nav aria-label="Полки">{tabs.map(([id,label,Icon])=>
        <button key={id} aria-label={label} aria-pressed={tab===id} onClick={()=>{
          cancel();select('');setTab(id);soundPop();tray.current?.scrollTo(0,0)
        }}><Icon/></button>)}
      </nav>
      <div ref={tray} className="nest-tray" key={tab}>
        {tab==='decor'?<>
          <button className="nest-classic" onClick={()=>setClassic(true)} aria-label="Игра с обоями и фотографией"><img src={art('house')} alt=""/><Brush/></button>
          {paint.map((bg,i)=><button aria-label={'Цвет комнаты '+(i+1)} key={bg} style={{backgroundColor:bg}}
            aria-pressed={room.paint===i} onClick={()=>decorate({paint:i})}>{room.paint===i&&<Check/>}</button>)}
        </>:<>{tab==='pictures'&&<><button className="nest-paint" aria-label="Раскрасить новую картину" onClick={()=>play('coloring')}>
          <Brush/>
        </button><button className="nest-puzzle" aria-label="Собрать пазл" onClick={()=>play('puzzle')}><Puzzle/></button></>}{visible.map(item=>{
          const here=room.spots.some(s=>s.id===item.id);
          const elsewhere=home.rooms.findIndex(r=>r.spots.some(s=>s.id===item.id));
          return <button key={item.id} aria-label={(here?'Убрать — ':'Поставить — ')+item.name}
            aria-pressed={here} data-tray={item.id} data-person={tab==='friends'} {...bind(item.id)}>
            {pageOf(item.id)?<Framed page={pageOf(item.id)}/>:<img alt="" src={item.src} draggable={false}/>}
            {here?<Check/>:elsewhere>=0?<img alt={rooms[elsewhere]} src={art(roomIcons[elsewhere])}/>:null}
          </button>
        })}</>}
      </div>
      <button className="nest-more" aria-label="Листать полку" onClick={()=>{
        const el=tray.current!;
        el.scrollTo({left:el.scrollLeft+el.clientWidth>=el.scrollWidth-3?0:el.scrollLeft+el.clientWidth*.77,behavior:'smooth'});
      }}><ChevronRight/></button>
    </aside>
    {parcels&&<Parcels audio={audio} close={()=>setParcels(false)} play={play} place={id=>{
      setParcels(false);place(id);setTab(byId.get(id)!.group);react(id,'heart');
    }}/>}
  </main>
}
