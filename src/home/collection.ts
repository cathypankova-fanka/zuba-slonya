import { useContext, useEffect, useRef, useSyncExternalStore } from 'react';
import { CHARACTERS } from '../data/characters';
import { COLORING_PAGES } from '../data/coloringPages';
import { puzzlePages } from '../data/puzzles';
import type { AllGameMode } from '../data/kitchenData';
import { DishMode } from '../utils/wishes';

export const rooms = ['Гостиная','Спальня','Кухня'];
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
],id=>`/assets/items/play/${id}.webp`);
export const objects=items.map(i=>i.id);
export const guestId=(id:string)=>'friend-'+id;
export const catalog:Item[]=[...items,...CHARACTERS.map(c=>({
  id:guestId(c.id), name:c.name, size:18, src:c.imageSrc, group:'friends' as const,
})),...COLORING_PAGES.map(page=>({
  // Anna's own finished pages: never a prize, so they stay out of `objects`.
  id:'art-'+page, name:'Картина Анны', size:15, src:'', group:'pictures' as const,
})),...[...puzzlePages.values()].map(({page,name,src})=>({
  id:'art-'+page, name, size:18, src, group:'pictures' as const,
}))];
export const pageOf=(id:string)=>id.startsWith('art-')?id.slice(4):'';
export const byId=new Map(catalog.map(item=>[item.id,item]));

const themed:Partial<Record<AllGameMode,string>>={
  pizza:'pizza',cake:'cake',fruitart:'mixer',cookies:'cookie_heart',milkshake:'shake',drinks:'shake',
  icecream:'candy',soup:'oven',wardrobe:'tent',makeup:'mirror',face:'camera',lift:'train',train:'train',
  fishing:'fish',bubbles:'fish',music:'piano',simon:'piano',coloring:'rainbow',numbers:'clock',
  letters:'books',doctor:'puppy',weather:'hot_air_balloon',domino:'car',popit:'balloon',memory:'kitty',
  dice:'castle',bedtime:'owl_sticker',emotions:'panda_sticker',bigsmall:'dino',tshirt:'drawers',
  assembly:'books',tools:'train',pancakes:'banana',burger:'fridge',straws:'shake',feed:'cookie_heart',birthday:'cake',puzzle:'castle',
};
export type Spot={id:string;x:number;y:number};
export type Room={spots:Spot[]; paint:number; night:boolean};
export type Layout={room:number; rooms:Room[]};
type Home=Layout & {owned:string[]; gifts:string[]};
const initial=(paint:number,...placed:[string,number,number][]):Room=>({
  paint,night:false,spots:placed.map(([id,x,y])=>({id,x,y})),
});
const starter=[
  initial(0,['sun',50,94],['sofa',34,68],['plant',12,64],['chair',81,71],['bear',33,62],['friend-baby',58,85]),
  initial(1,['bed',25,73],['closet',84,66],['moon',51,62],['duckling',72,88]),
  initial(0,['tea',48,83],['seat',24,79],['teapot',47,67],['oven',84,67]),
];
const basic=[...starter.flatMap(r=>r.spots.map(s=>s.id)).filter(i=>objects.includes(i)),'table','apple','soccer_ball'];
const key='anna.home.v1';
export const giftCount=objects.length-basic.length;
let saved=true;
function read():Home {
  try{
    const raw=localStorage.getItem(key);
    if(raw){
      const h:Home=JSON.parse(raw);
      if(rooms[h.room] && h.rooms.length===rooms.length && Array.isArray(h.gifts) && Array.isArray(h.owned)){
        h.owned=Array.from(new Set([...basic,...h.owned.filter(i=>objects.includes(i))]));
        h.gifts=Array.from(new Set(h.gifts.filter(i=>objects.includes(i)&&!h.owned.includes(i))));
        h.rooms.forEach(r=>{r.spots=r.spots.filter(s=>byId.has(s.id)&&Number.isFinite(s.x)&&Number.isFinite(s.y))});
        return h;
      }
    }
  }catch{ /* A new room is still playable without storage. */ }
  return {room:0,rooms:starter,owned:basic,gifts:['pony']};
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
export function saveLayout({room,rooms}:Layout){ update({room,rooms}); }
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
