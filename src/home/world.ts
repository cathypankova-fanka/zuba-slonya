import type {AllGameMode} from '../data/kitchenData';

// The original scene stays at zero. A complete walk goes through all 35 scenes.
export const sections=[-2,-1,0,1,2];
const districts=['parlor','bedroom','kitchen','yard','park','beach','loft'];
export function nextDoor(room:number,zone:number,direction:number){
  const step=zone+direction;
  if(step>2)return {room:(room+1)%districts.length,zone:-2};
  if(step< -2)return {room:(room+districts.length-1)%districts.length,zone:2};
  return {room,zone:step};
}
type Effect='splash'|'dance'|'float'|'bake'|'roll'|'grow';
type Entry=[string,AllGameMode,string,string,string,Effect];
const entries:Entry[][]=[
  [
    ['Зимний сад','garden','butterfly_blue','Голубая бабочка','letka','grow'],
    ['Мастерская художницы','coloring','rainbow','Радуга художницы','carolina','float'],
    ['Музыкальный салон','music','music_note','Волшебная нотка','alex','dance'],
    ['Кукольный театр','emotions','dragon_cute','Дракончик','princess-1','dance'],
  ],[
    ['Лунная кроватка','bedtime','moon_sticker','Лунный месяц','owl','float'],
    ['Гардеробная','wardrobe','tiara','Диадема','princess-0','dance'],
    ['Салон красоты','makeup','magic_wand','Волшебная палочка','princess-2','float'],
    ['Сказочная библиотека','letters','play/book','Книга сказок','grandma','grow'],
  ],[
    ['Пекарня','cookies','play/cookie_hihi','Печенье Хи-Хи','bear','bake'],
    ['Пиццерия','pizza','pizza','Кусочек пиццы','dad','bake'],
    ['Кухня повара','soup','chef_hat','Колпак повара','mom','bake'],
    ['Кафе-мороженое','icecream','icecream','Вафельный рожок','pipa','bake'],
  ],[
    ['Оранжерея','garden','play/sunflower','Подсолнух','luchik','grow'],
    ['Пруд с мостиком','rain','frog_sticker','Лягушонок','frog','splash'],
    ['Фруктовая лавка','shoplist','tractor','Трактор','aunt','roll'],
    ['Садовая мастерская','tools','workshop/toolbox','Ящик с инструментами','grandpa','roll'],
  ],[
    ['Вокзал','train','rail/wagon','Вагончик','tim','roll'],
    ['Карусель','dice','unicorn_face','Весёлый единорожек','unicorn','dance'],
    ['Фонтан пузырей','bubbles','jellyfish_sticker','Медузка','bunny','splash'],
    ['Надувной замок','popit','lion_sticker','Львёнок','lion','dance'],
  ],[
    ['Бар у моря','milkshake','pineapple','Ананас','golubika','bake'],
    ['Рыбацкая пристань','fishing','whale','Китёнок','uncle','splash'],
    ['Жемчужная бухта','face','seahorse_sticker','Морской конёк','pyatnysh','splash'],
    ['Пиратский корабль','coins','pirate_hat','Пиратская шляпа','fox','roll'],
  ],[
    ['Обсерватория','weather','planet','Планета с кольцами','cat','float'],
    ['Чайная на ветках','cake','cake_slice','Кусочек торта','milo','bake'],
    ['Цветочная фотозона','birthday','flower_crown','Венок','princess-3','grow'],
    ['Воздушная гавань','delivery','airplane_sticker','Самолётик','dragon','float'],
  ],
];
const wings=entries.map((row,i)=>row.map(([name,mode,asset,title,host,effect],j)=>{
  const path=asset.startsWith('play/')?'items/'+asset:asset.includes('/')?asset:'items/accessories/'+asset;
  const code=districts[i]+'-'+j;
  return {name,mode,host,effect,wall:'/assets/world/'+code+'.webp',
    toy:{id:'find-'+code,name:title,size:effect==='roll'?20:16,group:'toys' as const,src:'/assets/'+path+'.webp'}};
}));
export type Wing=typeof wings[number][number];
export const finds=wings.flat();
export function wing(room:number,zone:number):Wing|undefined{
  if(!zone)return;
  return wings[room][zone<0?zone+2:zone+1];
}
export const isFind=(id:string)=>id.startsWith('find-');
