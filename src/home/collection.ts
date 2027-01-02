import { useContext, useEffect, useRef, useSyncExternalStore } from 'react';
import { cards,myCards } from '../data/primer';
import { CHARACTERS } from '../data/characters';
import { COLORING_PAGES } from '../data/coloringPages';
import { puzzlePages } from '../data/puzzles';
import type { AllGameMode } from '../data/kitchenData';
import { GROCERY } from '../data/shopGoods';
import {pals,thing,trinkets} from './lifeData';
import {finds,sections,wing} from './world';
import { DishMode } from '../utils/wishes';

export const rooms = ['Гостиная','Спальня','Кухня','Двор','Площадка','Пляж','Домик на дереве'];
export const loft=6;
export const club=(name:string)=>'/assets/club/'+name+'.webp';
export const outside=(id:string)=>'/assets/neighborhood/'+id+'.webp';
export const art = (id:string) => `/assets/nest/${id}.webp`;
export type Group = 'furniture'|'toys'|'food'|'friends'|'pictures';
export type Item = {id:string; name:string; size:number; group:Group; src:string};
const items:Item[]=[];
function add(group:Group, rows:[string,string,number][], src=art){
  for(const [id,name,size] of rows)items.push({id,name,size,group,src:src(id)});
}
add('furniture',[
  ['sofa','Диван',37],['chair','Кресло-котик',23],['table','Столик',26],['sun','Солнечный ковёр',41],
  ['bed','Кровать принцессы',32],['closet','Шкаф',24],['drawers','Комод',23],['books','Книжный шкаф',25],
  ['moon','Лунный ночник',16],['plant','Кашпо-котик',16],['tv','Телевизор',19],
  ['fridge','Холодильник',23],['oven','Плита',24],['tea','Стол для чаепития',31],['seat','Стульчик',16],
  ['mirror','Туалетный столик',28],['tent','Палатка',34],['clock','Часы',15],['rainbow','Радуга',22],
]);
add('toys',[
  ['bear','Плюшевый мишка',14],['pony','Единорог-качалка',24],['fish','Аквариум',18],
  ['piano','Рояль',24],['train','Паровозик',19],['candy','Автомат с конфетами',17],
]);
add('food',[
  ['teapot','Чайник',13],['mixer','Миксер',17],['cake','Торт',15],['pizza','Пицца',16],['shake','Коктейль',10],
]);
add('toys',[
  ['duckling','Утёнок',12],['car','Машинка',15],['soccer_ball','Мяч',11],['balloon','Шарик',12],
  ['rocket','Ракета',13],['drum','Барабан',14],['guitar','Гитара',13],['dino','Динозаврик',17],
  ['kitty','Котёнок-игрушка',13],['puppy','Щенок',14],['castle','Замок',20],['camera','Фотоаппарат',12],
  ['hot_air_balloon','Воздушный шар',17],['panda_sticker','Панда',14],['owl_sticker','Совушка-игрушка',14],
],id=>`/assets/items/accessories/${id}.webp`);
add('food',[
  ['apple','Яблочко',10],['banana','Банан',13],['cookie_heart','Печенье',11],
],id=>`/assets/items/play/${id==='apple'?'fa_apple':id}.webp`);
// The new scenery is available from the start. Only the original gift pool earns stars.
export const objects=items.map(i=>i.id);
const studio:Item[]=[
  {id:'fir',name:'Ёлка Хи-Хи',size:27,group:'furniture',src:'/assets/fir/fir.webp'},
  {id:'phone',name:'Телефон',size:16,group:'toys',src:club('phone')},
  {id:'instant',name:'Фотоаппарат со снимком',size:15,group:'toys',src:club('snap')},
  {id:'buffet',name:'Праздничный стол',size:35,group:'furniture',src:club('buffet')},
  {id:'records',name:'Проигрыватель',size:18,group:'toys',src:club('records')},
  {id:'pinata',name:'Пиньята',size:19,group:'toys',src:club('pinata')},
  {id:'disco',name:'Зеркальный шар',size:14,group:'toys',src:club('disco')},
  {id:'gold',name:'Звёздный шарик',size:13,group:'toys',src:club('gold')},
];
const outdoor:Item[]=[
  ...studio,
  ...([['tree','Яблоня',36],['post','Почтовый ящик',17],['can','Лейка',17],
    ['slide','Горка',38],['jump','Батут',34],['duck','Качалка',21],
    ['boat','Парусник',21],['pail','Ведёрко',16],['sand','Замок из песка',31],
    ['basket','Корзинка',17],['cash','Касса',18],['van','Фургон',24]] as [string,string,number][])
    .map(([id,name,size])=>({id,name,size,group:id==='basket'?'food' as const:'toys' as const,src:outside(id)})),
];
export const snackId=(id:string)=>id==='apple'?'apple':'snack-'+id;
const groceries=GROCERY.filter(g=>g.id!=='apple').map(g=>({
  id:snackId(g.id),name:g.name,size:12,src:g.src,group:'food' as const,
}));
export const guestId=(id:string)=>'friend-'+id;
export const isGuest=(id:string)=>id.startsWith('friend-');
export const isRoyal=(id:string)=>id.startsWith('friend-princess-');
const royal=['Хи-Хи','Вау','Пиу','Ой'].map((name,i)=>({
  id:guestId('princess-'+i),name:'Принцесса '+name,size:25,group:'friends' as const,
  src:'/assets/princess/helpers/'+['hihi','vau','piu','oi'][i]+'.webp',
}));
export const catalog:Item[]=[...items,...outdoor,...groceries,...pals,...finds.map(w=>w.toy),...CHARACTERS.map(c=>({
  id:guestId(c.id), name:c.name, size:18, src:c.imageSrc, group:'friends' as const,
})),...royal,...COLORING_PAGES.map(page=>({
  // Anna's own finished pages: never a prize, so they stay out of `objects`.
  id:'art-'+page, name:'Картина Анны', size:15, src:'', group:'pictures' as const,
})),...[...puzzlePages.values()].map(({page,name,src})=>({
  id:'art-'+page, name, size:18, src, group:'pictures' as const,
}))];
export const pageOf=(id:string)=>id.startsWith('art-')?id.slice(4):'';
export const byId=new Map(catalog.map(item=>[item.id,item]));

for(const t of trinkets)byId.set(t.id,t);
for(const c of cards.values())byId.set(c.key,{
  id:c.key,name:'Карточка '+c.ch,size:18,src:c.src,group:'pictures',
});
const themed:Partial<Record<AllGameMode,string>>={
  pizza:'pizza',cake:'cake',fruitart:'mixer',cookies:'cookie_heart',milkshake:'shake',drinks:'shake',
  icecream:'candy',soup:'oven',wardrobe:'tent',makeup:'mirror',face:'camera',lift:'train',train:'train',
  fishing:'fish',bubbles:'fish',music:'piano',simon:'piano',coloring:'rainbow',numbers:'clock',
  letters:'books',doctor:'puppy',weather:'hot_air_balloon',domino:'car',popit:'balloon',memory:'kitty',
  dice:'castle',bedtime:'owl_sticker',emotions:'panda_sticker',bigsmall:'dino',tshirt:'drawers',
  fir:'bear',assembly:'books',tools:'train',pancakes:'banana',burger:'fridge',straws:'shake',feed:'cookie_heart',birthday:'cake',puzzle:'castle',
};
export type Spot={id:string;x:number;y:number;level?:number;zone?:number;holds?:string;inside?:string};
export type Room={spots:Spot[]; paint:number; night:boolean; switches?:Record<string,number>};
export type Layout={room:number; rooms:Room[];zone?:number;visited?:string[]};
export type Snapshot={scene:number;people:{id:string;hat:string;mood:string}[];border:number};
export type Print=Snapshot & {key:string};
export const isPrint=(id:string)=>id.startsWith('print-');
function register(photo:Print){
  byId.set(photo.key,{id:photo.key,name:'Фотография с друзьями',size:19,group:'pictures',src:''});
}
function isPhoto(pic:Print){
  return pic&&typeof pic.key==='string'&&/^print-\d+$/.test(pic.key)
    &&Number.isInteger(pic.scene)&&Number.isInteger(pic.border)&&Array.isArray(pic.people)
    &&pic.people.length>0&&pic.people.length<=3&&pic.people.every(f=>f&&CHARACTERS.some(c=>c.id===f.id)
      &&typeof f.hat==='string'&&typeof f.mood==='string');
}
type Home=Layout & {neighbors?:boolean;visited:string[];photos:Print[];owned:string[]; gifts:string[];pantry:string[];delivery:string[];companion?:string};
const initial=(paint:number,...placed:[string,number,number][]):Room=>({
  paint,night:false,spots:placed.map(([id,x,y])=>({id,x,y})),
});
const starter=[
  initial(0,['sun',50,94],['sofa',34,68],['plant',12,64],['chair',81,71],['bear',33,62],['friend-baby',58,85],['phone',18,91]),
  initial(1,['bed',25,73],['closet',84,66],['moon',51,62],['duckling',72,88]),
  initial(0,['tea',48,83],['seat',24,79],['teapot',47,67],['oven',84,67],['basket',72,92]),
  initial(0,['tree',21,72],['can',24,93],['post',83,70],['van',60,89]),
  initial(0,['slide',24,77],['jump',55,94],['duck',85,78],['cash',13,96]),
  initial(0,['boat',43,56],['sand',73,87],['pail',47,94]),
  initial(0,['disco',49,40],['pinata',20,49],['gold',79,47],['buffet',51,83],['records',85,92],['instant',16,92]),
];
const basic=[...outdoor.map(o=>o.id),...starter.flatMap(r=>r.spots.map(s=>s.id)).filter(i=>objects.includes(i)),'table','apple','soccer_ball'];
const key='anna.home.v1';
export const giftCount=objects.filter(id=>!basic.includes(id)).length;
export const isFrame=(id:string)=>!!pageOf(id)||isPrint(id)||cards.has(id);
export const isWall=(id:string)=>isFrame(id)||['disco','pinata','gold'].includes(id)||['clock','rainbow','balloon','hot_air_balloon'].includes(id);
export function autoPosition(id:string,spots:Spot[]){
  if(isFrame(id)){
    // Pictures share the wall on both sides of the window and only avoid one another.
    const hung=spots.filter(s=>s.id!==id&&isWall(s.id));
    const gap=(p:Spot)=>Math.min(99,...hung.map(s=>Math.hypot(s.x-p.x,(s.y-p.y)*.6)));
    const clubWall=spots.some(s=>s.id==='disco'||s.id==='pinata');
    const free=clubWall?[34,66,12,88].map(x=>({x,y:33,id})).concat([34,66,12,88].map(x=>({x,y:52,id}))):
      [42,62].flatMap(y=>[11,89,23.5,76.5].map(x=>({x,y,id})));
    return free.find(p=>gap(p)>11)??free.sort((a,b)=>gap(b)-gap(a))[0];
  }
  const wall=isWall(id);
  const candidates=(wall?[32,42]:[91,70,80]).flatMap(y=>
    [50,24,76,12,88,37,63].map(x=>({x,y,id})));
  const distance=(p:Spot)=>Math.min(...spots.filter(s=>s.id!==id&&s.id!=='sun').map(s=>Math.hypot(s.x-p.x,(s.y-p.y)*1.25)-byId.get(s.id)!.size*.33));
  return candidates.sort((a,b)=>distance(b)-distance(a))[0];
}

// Old saves have no zone field. Their coordinates refer to the central room.
export const inZone=(spot:Spot,zone=0)=>(spot.zone??0)===zone;
export function localSpots(room:Room,zone=0){
  return room.spots.filter(s=>!s.inside&&inZone(s,zone));
}
const findIds=new Set(finds.map(w=>w.toy.id));
const smallToys=new Set(['bear','soccer_ball','car','train','guitar','drum','rocket','dino','kitty','puppy','duckling','panda_sticker','owl_sticker','camera','balloon']);
export const canHold=(id:string)=>findIds.has(id)||smallToys.has(id)||thing.has(id)&&thing.get(id)?.use!=='eat';
let saved=true;
// Welcome each new neighbour once, without relocating any of Anna's furniture.
function welcome(h:Home){
  if(h.neighbors)return h;
  const preferred=[[51,87],[47,94],[42,85],[34,95],[23,81],[36,89]];
  const rooms=h.rooms.map((r,i)=>{
    if(!i||r.spots.some(s=>!s.inside&&inZone(s)&&isGuest(s.id)))return r;
    const id=pals[i-1].id;
    const [x,y]=preferred[i-1];
    const spots=localSpots(r);
    const spot=spots.some(s=>Math.abs(s.x-x)<12&&Math.abs(s.y-y)<9)?autoPosition(id,spots):{id,x,y};
    return {...r,spots:[...r.spots,spot]};
  });
  return {...h,rooms,neighbors:true};
}
function read():Home {
  try{
    const raw=localStorage.getItem(key);
    if(raw){
      const h:Home=JSON.parse(raw);
      if(rooms[h.room] && Array.isArray(h.rooms) && h.rooms.length>=3 && h.rooms.length<=rooms.length && Array.isArray(h.gifts) && Array.isArray(h.owned)){
        // Extend original three-room saves in place, keeping the previous room and all positions.
        if(h.rooms.length===3){
          const kitchen=h.rooms[2].spots.filter(s=>byId.has(s.id));
          h.rooms[2].spots.push(autoPosition('basket',kitchen));
        }
        h.photos=Array.isArray(h.photos)?h.photos.filter(isPhoto):[];
        h.photos.forEach(register);
        if(h.rooms.length<=loft){
          const lounge=h.rooms[0].spots.filter(s=>byId.has(s.id));
          h.rooms[0].spots.push(autoPosition('phone',lounge));
        }
        h.rooms.push(...starter.slice(h.rooms.length));
        const food=(ids:string[])=>Array.isArray(ids)?ids.filter(id=>GROCERY.some(g=>g.id===id)):[];
        h.delivery=food(h.delivery);
        h.pantry=food(h.pantry);
        h.zone=sections.includes(h.zone??0)?h.zone:0;
        h.visited=Array.isArray(h.visited)?h.visited.filter(id=>findIds.has(id)):[];
        h.owned=Array.from(new Set([...basic,...h.owned.filter(i=>objects.includes(i)||findIds.has(i)),...h.pantry.map(snackId)]));
        h.gifts=Array.from(new Set(h.gifts.filter(i=>objects.includes(i)&&!h.owned.includes(i))));
        h.rooms.forEach(r=>{r.spots=r.spots.filter(s=>byId.has(s.id)&&Number.isFinite(s.x)&&Number.isFinite(s.y)).map(s=>sections.includes(s.zone??0)?s:{...s,zone:0})});
        const placed=new Set(h.rooms.flatMap(r=>r.spots.map(s=>s.id)));
        for(const r of h.rooms)for(const s of r.spots){
          if(!s.holds)continue;
          if(!isGuest(s.id)||!canHold(s.holds)||(!thing.has(s.holds)&&!h.owned.includes(s.holds))||placed.has(s.holds))delete s.holds;
          else placed.add(s.holds);
        }
        return welcome(h);
      }
    }
  }catch{ /* A new room is still playable without storage. */ }
  return welcome({room:0,zone:0,visited:[],rooms:starter,photos:[],owned:basic,gifts:['pony'],delivery:[],pantry:[]});
}
let home=read();
const listeners=new Set<()=>void>();
const subscribe=(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn)}};
const snapshot=()=>home;
export const useHome=()=>useSyncExternalStore(subscribe,snapshot);
export const isSaved=()=>saved;
function update(patch:Partial<Home>){
  home={...home,...patch};
  try{localStorage.setItem(key,JSON.stringify(home));saved=true}catch{saved=false}
  listeners.forEach(fn=>fn());
}
// Store a tiny scene description. No camera access or full screenshots in localStorage.
export function printPhoto(scene:Snapshot){
  let n=home.photos.length+1;
  while(byId.has('print-'+n))n++;
  const photo:Print={...scene,key:'print-'+n};
  register(photo);
  update({photos:[photo,...home.photos]});
  return photo;
}
function carrying(id:string){
  return home.rooms.flatMap(r=>r.spots).find(s=>s.id===id)?.holds;
}
export function bringFriends(ids:string[],room?:number){
  const destination=room??home.room,zone=room===undefined?home.zone??0:0;
  const requested=new Set(ids.map(guestId));
  const places=home.rooms.map((r,i)=>({...r,spots:r.spots.filter(s=>
    !requested.has(s.id)||(i===destination&&inZone(s,zone)))}));
  const here=places[destination];
  for(const id of requested){
    if(byId.has(id)&&!here.spots.some(s=>s.id===id))here.spots.push({...autoPosition(id,localSpots(here,zone)),zone,holds:carrying(id)});
  }
  update({rooms:places,room:destination,zone});
}
// Revisit a moved tree in its own room. Never add a second copy.
export function showFir(){
  const place=home.rooms.findIndex(r=>r.spots.some(s=>s.id==='fir'));
  if(place!==-1){visitPlace(place,undefined,home.rooms[place].spots.find(s=>s.id==='fir')!.zone);return}
  const rooms=home.rooms.slice();
  rooms[0]={...rooms[0],spots:[...rooms[0].spots,{id:'fir',x:65,y:55}]};
  update({room:0,rooms,zone:0});
}
export function hangPhoto(id:string){
  if(home.photos.some(photo=>photo.key===id))hang(id);
}
export function hangCard(id:string){
  if(cards.has(id)&&myCards().some(s=>s.id===id))hang(id);
}
function hang(id:string){
  const room=home.room;
  const zone=home.zone??0;
  if(localSpots(home.rooms[room],zone).some(s=>s.id===id))return;
  const places=home.rooms.map(r=>({...r,spots:r.spots.filter(s=>s.id!==id)}));
  const local=localSpots(places[room],zone);
  const preferred=cards.has(id)&&[85,58,43].find(x=>local.every(s=>Math.abs(s.x-x)>15||Math.abs(s.y-40)>12));
  const point=preferred?{id,x:preferred,y:40}:autoPosition(id,local);
  places[room].spots.push({...point,zone});
  update({rooms:places});
}
export function follow(id:string){update({companion:id})}
// Preview the same host while panning as the one that greets us on arrival.
// A placed guest never leaves Anna's chosen spot without her asking.
export function hostOnArrival(state:Home,room:number,zone:number):Spot|undefined{
  const side=wing(room,zone);
  if(!side||state.visited.includes(side.toy.id))return;
  const id=guestId(side.host);
  if(!byId.has(id)||state.rooms.some(r=>r.spots.some(s=>s.id===id)))return;
  return {id,x:25,y:81,zone};
}
export function visitPlace(room:number,held?:string,zone=0){
  const id=home.companion;
  const side=wing(room,zone);
  const first=side&&!home.visited.includes(side.toy.id);
  const visited=first?[...home.visited,side.toy.id]:home.visited;
  const host=hostOnArrival(home,room,zone);
  const move=id&&id!==held&&byId.has(id)&&id.startsWith('friend-')&&!localSpots(home.rooms[room],zone).some(s=>s.id===id);
  if(!host&&!move){update({room,zone,visited});return}
  const places=home.rooms.map(r=>({...r,spots:r.spots.filter(s=>!move||s.id!==id)}));
  const here=places[room];
  if(host&&host.id!==id&&host.id!==held)here.spots.push(host);
  if(move&&id){
    const local=localSpots(here,zone);
    const point=side&&local.every(s=>Math.abs(s.x-50)>15)?{id,x:50,y:91}:autoPosition(id,local);
    here.spots.push({...point,zone,holds:carrying(id)});
  }
  update({room,zone,visited,rooms:places});
}
export function saveLayout({room,rooms,zone=0,visited=home.visited}:Layout){ update({room,rooms,zone,visited}); }
export function collectFind(id:string){
  if(findIds.has(id)&&!home.owned.includes(id))update({owned:[...home.owned,id]});
}
// A new parcel never overwrites an uncollected one. Foods are reusable like the other dollhouse props.
export function deliver(ids:string[]){
  update({delivery:[...home.delivery,...ids]});
}
export function stock(ids:string[],unpack=false){
  const pantry=[...new Set([...ids,...home.pantry])];
  update({pantry,owned:[...new Set([...home.owned,...ids.map(snackId)])],...(unpack?{delivery:[]}: {})});
}
export function unwrap(){
  const [id,...gifts]=home.gifts;
  if(id)update({owned:[...home.owned,id],gifts});
  return id;
}
export function nextPrize(mode:AllGameMode){
  const left=objects.filter(i=>!home.owned.includes(i)&&!home.gifts.includes(i));
  if(!left.length)return;
  const preferred=themed[mode];
  const index=[...mode].reduce((n,ch)=>n+ch.charCodeAt(0),0);
  return preferred&&left.includes(preferred)?preferred:left[index%left.length];
}
export function award(mode:AllGameMode|null){
  if(!mode)return;
  const id=nextPrize(mode);
  if(!id)return;
  update({gifts:[...home.gifts,id]});
  window.dispatchEvent(new Event('anna-gift'));
}
// A transition to a completed round earns one parcel, including under StrictMode.
export function useGift(finished:boolean){
  const mode=useContext(DishMode);
  const completed=useRef(false);
  useEffect(()=>{
    if(finished&&!completed.current)award(mode);
    completed.current=finished;
  },[mode,finished]);
}
