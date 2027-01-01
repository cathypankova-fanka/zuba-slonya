import React,{useEffect,useRef,useState} from 'react';
import {Footprints,Play,Armchair,ArrowDownToLine,Blocks,Brush,Check,ChevronRight,CloudOff,Heart,Image as Picture,Moon,Palette,Puzzle,Star,Sun,Undo2,Users,Utensils} from 'lucide-react';
import { CHARACTERS, type CharacterItem } from '../data/characters';
import { getCharacterEatAnimationUrl } from '../data/miniGamesData';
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
import {
  art,autoPosition,byId,catalog,club,follow,guestId,isFrame,isPrint,isSaved,isWall,loft,outside,
  pageOf,rooms,saveLayout,snackId,stock,useHome,visitPlace,type Group,type Layout,type Print,type Spot,
} from './collection';
import { Fir } from '../fir/Fir';
import { partyCake } from '../utils/partyCake';
import { PhotoStudio, Frame, firstPicture } from './PhotoStudio';
import { Atlas, Window, Places, Rider, Scenery, Shipment, rides, roomIcons, walls } from './Neighborhood';
import { wishes,hasSticker } from '../utils/wishes';
import { Parcels } from './Parcels';
import './home.css';

type Tab=Group|'decor';
type Props={character:CharacterItem;soundEnabled:boolean;play:(mode:AllGameMode,guest?:CharacterItem)=>void;openPictures?:boolean};
type Grip={id:string;pointer:number;sx:number;sy:number;offsetX:number;offsetY:number;shelf:boolean;moved:boolean;scroll:number;sliding:boolean};
const tabs=[
  ['furniture','Мебель',Armchair],['toys','Игрушки',Blocks],['food','Угощения',Utensils],
  ['friends','Пригласить друзей',Users],['pictures','Картины Анны',Picture],['decor','Обои и свет',Palette],
] as const;
// Keep placing and playing with a toy separate. The preview only appears on selection.
const activities:Partial<Record<string,AllGameMode>>={
  fir:'fir',phone:'phone',buffet:'birthday',records:'music',pinata:'birthday',disco:'simon',gold:'bubbles',
  basket:'shoplist',cash:'shopheroes',van:'delivery',post:'phone',can:'garden',tree:'fruitart',
  slide:'dice',jump:'bubbles',duck:'bigsmall',boat:'fishing',sand:'lift',pail:'picnic',duckling:'wash',
  drum:'simon',guitar:'music',car:'delivery',candy:'coins',mirror:'makeup',drawers:'tshirt',owl_sticker:'bedtime',
  tent:'picnic',hot_air_balloon:'weather',panda_sticker:'emotions',cookie_heart:'cookies',shake:'straws',
  train:'train',piano:'music',fish:'fishing',bear:'doctor',balloon:'bubbles',
  oven:'pizza',mixer:'milkshake',fridge:'fruitart',tea:'cake',closet:'wardrobe',
  clock:'numbers',rainbow:'coloring',books:'puzzle',bed:'bedtime',plant:'garden',
};
const paint=['#ffc5a0','#ccafff','#88ddff','#b3f690','#ffaccf','#ffe676'];
const hues=[0,-95,182,98,-35,26];
const people=new Map(CHARACTERS.map(c=>[guestId(c.id),c] as const));

const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));
const recipe:Record<string,AllGameMode>={
  apple:'fruitart',banana:'fruitart',strawberry:'milkshake',pineapple:'skewers',cherry:'cake',kiwi:'fruitart',
  tomato:'pizza',lettuce:'sandwich',potato:'soup',pickles:'burger',avocado:'sandwich',
  cookie_heart:'cookies',cookie_star:'cookies',cake:'birthday',cupcake:'cake',milk:'milkshake',
  pizza:'pizza',egg:'pancakes',orange:'drinks',icecream:'icecream',grape:'fruitart',watermelon:'drinks',
};
const bake:Record<string,string>={
  apple:'cookie_star',banana:'cupcake',strawberry:'cake',cherry:'cake',pineapple:'pizza',
  egg:'cupcake',milk:'cupcake',tomato:'pizza',potato:'pizza',orange:'cookie_heart',
};
const isSnack=(id:string)=>byId.get(id)?.group==='food' &&!['mixer','basket'].includes(id);
function Memory({id}:{id:string}){
  const photo=useHome().photos.find(p=>p.key===id);
  return photo?<Frame photo={photo}/>:null;
}
function Piece({id}:{id:string}){
  const person=people.get(id);
  if(id==='fir')return <Fir/>;
  if(isPrint(id))return <Memory id={id}/>;
  if(pageOf(id))return <Framed page={pageOf(id)}/>;
  return person?<Doll person={person}/>:<img src={byId.get(id)!.src} alt="" draggable={false}/>;
}

export function AnnaHome({character,soundEnabled:audio,play,openPictures}:Props){
  const home=useHome();
  const pictures=usePictures();
  const room=home.rooms[home.room];
  const [classic,setClassic]=useState(false);
  const [parcels,setParcels]=useState(false);
  const [tab,setTab]=useState<Tab>(openPictures?'pictures':home.room===2&&home.pantry.length?'food':'furniture');
  const evening=home.room===loft&&room.night;
  const wall=evening?club('night'):walls[home.room];
  const [studio,shoot]=useState<Print|true|null>(null);
  const [dancing,dance]=useState(false);
  const [treats,spill]=useState<string[]>([]);
  useEffect(()=>{dance(false);spill([])},[home.room]);
  const [atlas,map]=useState(false);
  const [unloading,unload]=useState(false);
  const [aim,target]=useState(-1);
  const [motion,animate]=useState<{id:string;friend:CharacterItem;key:number}|null>(null);
  const root=useRef<HTMLElement>(null);
  const swipe=useRef<{x:number;y:number;pointer:number}|null>(null);
  const suppressClick=useRef(false);
  const visitor=useRef(0);
  const rideTimer=useRef(0);
  const crossing=useRef({index:-1,timer:0});
  useEffect(()=>()=>{clearTimeout(rideTimer.current);clearTimeout(crossing.current.timer)},[]);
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
  if(tab==='food'){
    const first=[...home.pantry.map(snackId),'basket'];
    visible.sort((a,b)=>(first.indexOf(a.id)+1||100)-(first.indexOf(b.id)+1||100));
  }
  if(tab==='pictures'){
    const puzzles=puzzleBook().album.map(page=>byId.get('art-'+page)!);
    if(openPictures)visible.unshift(...puzzles);
    else visible.push(...puzzles);
    if(!openPictures)visible.unshift(...home.photos.map(p=>byId.get(p.key)!));
    else visible.push(...home.photos.map(p=>byId.get(p.key)!));
  }
  const soundPop=()=>sound.playTapPop(audio,4);
  function cancel(){
    grip.current=null;setDrag(null);target(-1);
    clearTimeout(crossing.current.timer);crossing.current.index=-1;
  }
  function go(i:number,carrying=false){
    if(!carrying)cancel();
    select('');setEffect(null);animate(null);map(false);
    visitPlace(i,carrying?grip.current?.id:undefined);
    sound.playGameFlip(audio);
  }
  function visit(){
    const next=CHARACTERS.filter(c=>!room.spots.some(s=>s.id===guestId(c.id)));
    if(!next.length){setTab('friends');return}
    const person=next[visitor.current++%next.length];
    place(guestId(person.id));playVoice('hero_'+person.id,audio,undefined,'replace');
  }
  function ride(id:string,person?:CharacterItem){
    const who=person??people.get(selected)??people.get(home.companion??'')??people.get(room.spots.find(s=>people.has(s.id))?.id??'')??character;
    clearTimeout(rideTimer.current);
    animate({id,friend:who,key:performance.now()});
    const delay=id==='bed'?3300:2050;
    rideTimer.current=window.setTimeout(()=>animate(null),delay);
    if(id==='boat')sound.playWaterRinse(audio);
    else if(id==='slide')sound.playCakeWhoosh(audio);
    else if(id!=='bed')sound.playGameOk(audio,id==='jump'?4:2);
  }
  function changeLevel(id:string,level:number){
    decorate({spots:room.spots.map(s=>s.id===id?{...s,level}:s)});
  }
  function prepare(id:string){
    const food=bake[id.replace(/^snack-/,'')];
    const stove=room.spots.find(s=>s.id==='oven');
    if(!food||!stove)return false;
    stock([food]);
    const result=snackId(food);
    place(result,{id:result,x:stove.x+(stove.x<50?15:-15),y:Math.min(89,stove.y+4)});
    react('oven',result);sound.playOvenDing(audio);
    setTab('food');tray.current?.scrollTo(0,0);
    return true;
  }
  function water(){
    if(!room.spots.some(s=>s.id==='tree'))return false;
    changeLevel('tree',3);react('tree','can');sound.playWaterRinse(audio);
    return true;
  }
  function build(){
    const sand=room.spots.find(s=>s.id==='sand');
    if(!sand){place('sand');return}
    const next=((sand.level??3)+1)%4;
    changeLevel('sand',next);react('sand',next===3?'heart':'pail');
    if(next===3)sound.playGameReward(audio);
    else sound.playCakeSquish(audio);
  }
  function pickup(){
    stock(home.delivery,true);unload(false);go(2);setTab('food');tray.current?.scrollTo(0,0);
    sparkleBurst(innerWidth/2,innerHeight*.54,28);sound.playGameReward(audio);
  }
  function commit(next:Layout['rooms']){
    setHistory(h=>[...h.slice(-19),{room:home.room,rooms:home.rooms}]);
    saveLayout({room:home.room,rooms:next});
  }
  function decorate(patch:Partial<typeof room>){
    commit(home.rooms.map((r,i)=>i===home.room?{...r,...patch}:r));
    soundPop();
  }
  function putAway(id:string){
    if(home.companion===id)follow('');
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
    if(who&&isSnack(selected)){
      sound.playGameChomp(audio);react(id,selected);select('');return;
    }
    if(who){
      playVoice('hero_'+who.id,audio,undefined,'replace');
      react(id,'heart');soundPop();return;
    }
    if(id==='instant'||id==='camera'||isPrint(id)){
      shoot(home.photos.find(p=>p.key===id)??true);soundPop();return;
    }
    if(id==='pinata'){
      const count=(room.spots.find(s=>s.id===id)?.level??0)+1;
      changeLevel(id,count%3);sound.playDrum(audio,'tom');react(id,'heart');
      if(count===3){
        spill(['donut','lollipop','cookie_star']);sound.playGameReward(audio);
        sparkleBurst(innerWidth*.48,innerHeight*.42,32);
      }
      return;
    }
    if(id==='records'||id==='disco'){
      if(!dancing&&!room.spots.some(s=>people.has(s.id)))visit();
      dance(!dancing);sound.playClack(audio);react(id,'heart');return;
    }
    if(id==='oven'&&isSnack(selected)&&prepare(selected))return;
    if(id==='post'){visit();return}
    if(id==='van'&&home.delivery.length){unload(true);return}
    if(id==='can'&&water())return;
    if(id==='tree'){
      const count=room.spots.find(s=>s.id===id)?.level??0;
      if(!count){water();return}
      changeLevel('tree',count-1);stock(['apple']);setTab('food');tray.current?.scrollTo(0,0);
      react(id,'apple');sound.playGamePop(audio,count);
      return;
    }
    if(id==='pail'||id==='sand'){build();return}
    if(rides.includes(id))ride(id);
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
  function place(id:string,point=autoPosition(id,room.spots),dest=home.room){
    const size=byId.get(id)!.size;
    const margin=size*.56; // Leave room for the larger portrait scale.
    const origin=home.rooms.flatMap(r=>r.spots).find(s=>s.id===id);
    const spot={level:origin?.level,id,x:clamp(point.x,margin,100-margin),y:clamp(point.y,isWall(id)?30:48,isFrame(id)?62:97)};
    // A toy belongs to only one room. Moving it never consumes a gift.
    setHistory(h=>[...h.slice(-19),{room:home.room,rooms:home.rooms}]);
    saveLayout({room:dest,rooms:home.rooms.map((r,i)=>{
      const spots=r.spots.filter(s=>s.id!==id);
      if(i===dest)spots.push(spot);
      return {...r,spots};
    })});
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
    // WebKit can retarget the click following an object tap to the empty floor.
    // The pointerup already handled this gesture, including drags from the shelf.
    suppressClick.current=true;
    root.current!.setPointerCapture(e.pointerId);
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
    const i=destination(e);
    if(i===crossing.current.index)return;
    target(i);clearTimeout(crossing.current.timer);
    crossing.current.index=i;
    if(i>=0&&i!==home.room)crossing.current.timer=window.setTimeout(()=>{
      if(grip.current===g)go(i,true);
    },470);
  }
  function destination(e:React.PointerEvent){
    const el=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-target]');
    return el?Number(el.dataset.target):-1;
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
    const dest=destination(e);
    if(dest>=0){
      if(!home.rooms[dest].spots.some(s=>s.id===g.id))
        place(g.id,autoPosition(g.id,home.rooms[dest].spots),dest);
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
      sound.playGameChomp(audio);react(guest.id,g.id);sparkleBurst(e.clientX,e.clientY,12);
      return;
    }
    const receiver=room.spots.filter(s=>{
      if(s.id===g.id)return false;
      if(isSnack(g.id))return s.id==='oven';
      if(g.id==='can')return s.id==='tree';
      if(g.id==='pail')return s.id==='sand';
      return people.has(g.id)&&rides.includes(s.id);
    }).find(s=>{
      const r=stage.current!.querySelector('[data-object="'+s.id+'"]')!.getBoundingClientRect();
      return e.clientX>r.left-14&&e.clientX<r.right+14&&e.clientY>r.top-20&&e.clientY<r.bottom+20;
    });
    if(receiver&&isSnack(g.id)){
      if(prepare(g.id))return;
    }else if(receiver){
      if(g.id==='can'){water();return}
      if(g.id==='pail'){build();return}
      if(g.shelf||!room.spots.some(s=>s.id===g.id))place(g.id);
      ride(receiver.id,people.get(g.id));return;
    }
    place(g.id,drop);
  }
  const bind=(id:string,spot?:Spot)=>({
    onPointerDown:(e:React.PointerEvent<HTMLButtonElement>)=>begin(e,id,spot),

    onClick:(e:React.MouseEvent)=>{if(e.detail===0){if(spot)interact(id);else fromTray(id)}}
  });
  const pieceStyle=(spot:Spot):React.CSSProperties=>{
    const item=byId.get(spot.id)!;
    return {
      left:spot.x+'%',top:spot.y+'%',
      '--size':`calc(var(--unit) * ${item.size})`,
      '--coat':['#eb578e','#58a1f7','#9964eb','#24b88a'][spot.id.length%4],
      zIndex:spot.id==='sun'||isFrame(spot.id)?1:Math.round(spot.y)+(item.group==='furniture'?0:item.group==='friends'?16:25)
    } as React.CSSProperties;
  };
  const chosen=people.get(selected);
  const activity=chosen?wishes(chosen.id).find(m=>!hasSticker(chosen.id,m))??wishes(chosen.id)[0]:
    activities[selected]??recipe[selected.replace(/^snack-/,'')]??(isSnack(selected)?'feed':undefined);
  if(classic)return <HouseMission character={character} soundEnabled={audio}/>;
  return <main ref={root} onPointerDownCapture={e=>{if(e.isPrimary)suppressClick.current=false}} onPointerMove={move} onPointerUp={end}
    onLostPointerCapture={e=>{if(grip.current?.pointer===e.pointerId)cancel()}}
    onPointerCancel={e=>{if(grip.current?.pointer===e.pointerId)cancel();swipe.current=null}}
    className="anna-home" aria-label="Домик Анны" data-night={room.night} data-evening={evening} data-disco={dancing}>
    <div className="nest-stage" ref={stage} aria-label={rooms[home.room]}
      onPointerDown={e=>{
        const backdrop=e.target===e.currentTarget||(e.target as Element).closest('.garden-door,.garden-wheel,.garden-light');
        if(e.isPrimary&&backdrop&&!grip.current){
          swipe.current={x:e.clientX,y:e.clientY,pointer:e.pointerId};
          (e.target as Element).setPointerCapture(e.pointerId);
        }
      }}
      onPointerUp={e=>{
        const start=swipe.current;
        if(!start||start.pointer!==e.pointerId)return;
        swipe.current=null;
        const dx=e.clientX-start.x,dy=e.clientY-start.y;
        if(Math.hypot(dx,dy)>16)suppressClick.current=true;
        if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.25)go((home.room+rooms.length+(dx<0?1:-1))%rooms.length);
      }}
      onClickCapture={e=>{if(suppressClick.current&&e.detail)e.stopPropagation()}}
      onClick={e=>{
        if(e.target!==e.currentTarget||!selected||!stage.current)return;
        const b=stage.current.getBoundingClientRect();
        place(selected,{id:selected,x:100*(e.clientX-b.left)/b.width,y:100*(e.clientY-b.top)/b.height});
        select('');
      }}>
      <img key={wall} className="nest-wall" src={wall} alt="" draggable={false} fetchPriority="high"
        onLoad={()=>setReady(wall)} onError={()=>setReady(wall)} style={{filter:'hue-rotate('+hues[room.paint]+'deg)'}}/>
      {ready!==wall&&<div className="nest-loading" role="status" aria-label="Открываем домик"><img src={art('house')} alt=""/></div>}
      {room.night&&<div className="nest-stars">{Array.from({length:14},(_,i)=>
        <Star key={i} style={{left:4+i*7+'%',top:19+(i*17)%27+'%',animationDelay:-i*.4+'s'}} fill="currentColor"/>)}</div>}
      {home.room===3&&<button className="garden-door" aria-label="Войти в домик" onClick={()=>go(0)}/>}
      {home.room===4&&<button className="garden-wheel" aria-label="Колесо обозрения" onClick={()=>{
        ride('wheel');sparkleBurst(innerWidth*.5,stage.current!.clientHeight*.32,18);
      }}>{motion?.id==='wheel'&&<Rider key={motion.key} person={motion.friend} ride="wheel"/>}</button>}
      {home.room===5&&<button className="garden-light" aria-label="К поезду у маяка" onClick={()=>play('train')}/>}
      {home.room===3&&!!home.delivery.length&&!room.spots.some(s=>s.id==='van')&&
        <button className="garden-arrival" aria-label="Забрать посылку" onClick={()=>unload(true)}><img alt="" src={outside('van')}/></button>}
      {dancing&&<div className="loft-disco" aria-hidden>{[0,1,2,3,4,5].map(i=><i key={i}/>)}</div>}
      {!!treats.length&&<div className="loft-sweets">{treats.map(id=><button key={id}
        aria-label={'Собрать — '+byId.get(snackId(id))!.name} onClick={()=>{
          stock([id]);setTab('food');tray.current?.scrollTo(0,0);sound.playBubblePop(audio);spill(treats.filter(t=>t!==id))
        }}><img alt="" src={byId.get(snackId(id))!.src}/></button>)}</div>}
      {room.spots.map(s=>{
        const item=byId.get(s.id)!;
        const active=effect?.id===s.id;
        const eater=active&&isSnack(effect.icon??'')?people.get(s.id):null;
        return <button key={s.id} aria-label={item.name} data-object={s.id} className="nest-object"
          aria-pressed={selected===s.id} style={pieceStyle(s)} data-moving={drag?.id===s.id} data-riding={motion&&guestId(motion.friend.id)===s.id}
          data-level={s.level??3} data-active={motion?.id===s.id}
          data-kind={item.group} {...bind(s.id,s)}>
          {home.companion===s.id&&<Footprints className="garden-buddy"/>}
          <span key={active?effect.key:0} className="nest-figure" data-play={active}><Piece id={s.id}/>
            {s.id==='buffet'&&<img className="loft-cake" src={partyCake()} alt=""/>}
            {s.id==='pinata'&&!!s.level&&<span className="loft-hits">{[1,2,3].map(n=><Star key={n} fill={n<=s.level!?'gold':'#745699'}/>)}</span>}
            <Scenery id={s.id} level={s.level??0}/>
            {motion?.id===s.id&&<Rider key={motion.key} person={motion.friend} ride={s.id}/>}
            {s.id==='van'&&!!home.delivery.length&&<img alt="Посылка" className="garden-bag" src={outside('basket')}/>}
          </span>
          {eater&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&<span className="garden-bite" key={'bite'+effect?.key}>
            <img src={getCharacterEatAnimationUrl(eater.id)} alt=""/>
          </span>}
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
        <Places go={go} open={()=>map(true)} carry={!!drag} aim={aim}/>
        <button className="nest-btn nest-time" aria-label={room.night?'Включить свет':'Выключить свет'} onClick={()=>decorate({night:!room.night})}>
          {room.night?<Sun/>:<Moon/>}
        </button>
        <button className="nest-box" aria-label="Подарки" data-pending={home.gifts.length>0} onClick={()=>{setParcels(true);soundPop()}}>
          <img alt="" src={art('gift')}/>{home.gifts.length>0&&<b>{home.gifts.length}</b>}
        </button>
      </nav>
      {selected&&<button className="nest-btn nest-store" aria-label="Убрать на полку" onClick={()=>putAway(selected)}><ArrowDownToLine/></button>}
      {chosen&&!drag&&<button className="nest-btn garden-follow" aria-label="Гулять вместе" aria-pressed={selected===home.companion}
        onClick={()=>{
          follow(home.companion===selected?'':selected);
          sound.playGameOk(audio);react(selected,'heart');
        }}><Footprints/></button>}
      {activity&&!drag&&<button key={activity} className="nest-play" aria-label={'Играть — '+MAP_MARKERS.find(m=>m.mode===activity)?.aria}
        onClick={()=>play(activity,chosen??people.get(home.companion??''))}>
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
        </>:<>{tab==='friends'&&<button aria-label="Позвонить другу" onClick={()=>play('phone')}><img alt="" src={club('phone')}/></button>}
        {tab==='toys'&&<button aria-label="Починить игрушку" onClick={()=>play('tools')}>
          <span className="nest-tools"><img alt="" src="/assets/workshop/toolbox.webp"/><img alt="" src="/assets/workshop/hammer.webp"/><img alt="" src="/assets/workshop/drill.webp"/></span>
          <Play fill="currentColor"/>
        </button>}
        {tab==='pictures'&&<><button aria-label="Общее фото" onClick={()=>shoot(true)}><img alt="" src={club('snap')}/></button><button className="nest-paint" aria-label="Раскрасить новую картину" onClick={()=>play('coloring')}>
          <Brush/>
        </button><button className="nest-puzzle" aria-label="Собрать пазл" onClick={()=>play('puzzle')}><Puzzle/></button></>}{visible.map(item=>{
          const here=room.spots.some(s=>s.id===item.id);
          const elsewhere=home.rooms.findIndex(r=>r.spots.some(s=>s.id===item.id));
          return <button key={item.id} aria-label={(here?'Убрать — ':'Поставить — ')+item.name}
            aria-pressed={here} data-tray={item.id} data-person={tab==='friends'} {...bind(item.id)}>
            {item.id==='fir'?<Fir/>:isPrint(item.id)?<Memory id={item.id}/>:pageOf(item.id)?<Framed page={pageOf(item.id)}/>:<img alt="" src={item.src} draggable={false}/>}
            {here?<Check/>:elsewhere>=0?<img alt={rooms[elsewhere]} src={roomIcons[elsewhere]}/>:null}
          </button>
        })}</>}
      </div>
      <button className="nest-more" aria-label="Листать полку" onClick={()=>{
        const el=tray.current!;
        el.scrollTo({left:el.scrollLeft+el.clientWidth>=el.scrollWidth-3?0:el.scrollLeft+el.clientWidth*.77,behavior:'smooth'});
      }}><ChevronRight/></button>
    </aside>
    {studio&&<Window name="Фотозона" close={()=>shoot(null)}>
      <PhotoStudio audio={audio} review={studio===true?undefined:studio}
        initial={studio===true?firstPicture([
          ...room.spots.filter(s=>people.has(s.id)).map(s=>people.get(s.id)!.id),
          'baby',character.id,
        ],evening?walls.length:home.room):studio}
        hang={photo=>{
          shoot(null);setTab('pictures');tray.current?.scrollTo(0,0);
          if(!room.spots.some(s=>s.id===photo.key))place(photo.key);
          else select(photo.key);
        }}/>
    </Window>}
    {atlas&&<Atlas close={()=>map(false)} go={go}/>}
    {unloading&&<Shipment close={()=>unload(false)} unpack={pickup}/>}
    {parcels&&<Parcels audio={audio} close={()=>setParcels(false)} play={play} place={id=>{
      setParcels(false);place(id);setTab(byId.get(id)!.group);react(id,'heart');
    }}/>}
  </main>
}
