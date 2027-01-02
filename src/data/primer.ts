import { DIGITS, LETTERS, type Glyph } from './glyphs';

export type PrimerKind = 'letters' | 'numbers';
export type Card = Glyph & { key:string; kind:PrimerKind; word:string; src:string };
const apple='/assets/items/play/fa_apple.webp';
const local=(name:string)=>'/assets/abc/'+name+'.webp';
const toy=(name:string)=>'/assets/items/accessories/'+name+'.webp';

// Use the same examples as the two sets of recorded voices.
// The signs have name-only recordings. Highlight them inside familiar words.
const words:Record<string,[string,string]>={
  a:['Арбуз',toy('watermelon')], b:['Банан',toy('banana')], v:['Виноград','/assets/items/play/grape.webp'],
  g:['Гриб',local('mushroom')], d:['Дом','/assets/nest/house.webp'], ye:['Енот',local('raccoon')],
  yo:['Ёжик',local('hedgehog')], zh:['Жираф',local('giraffe')], z:['Заяц',local('hare')],
  i:['Индюк',local('turkey')], ik:['Йогурт',local('yogurt')], k:['Кот',toy('kitty')],
  l:['Лев',toy('lion_sticker')], m:['Мяч',toy('soccer_ball')], n:['Носок',local('sock')],
  o:['Облако',toy('cloud_sticker')], p:['Пингвин',toy('penguin')], r:['Рыбка',toy('fish')],
  s:['Солнце',toy('sun')], t:['Торт','/assets/nest/cake.webp'], u:['Утка',toy('duckling')],
  f:['Фонарик',local('flashlight')], h:['Хлеб',local('bread')], ts:['Цветок','/assets/items/play/daisy.webp'],
  ch:['Часы',local('clock')], sh:['Шарик',toy('balloon')], sch:['Щенок',toy('puppy')],
  hard:['Объятия',local('hug')], y:['Сыр',local('cheese')], soft:['Конь',local('pony')],
  e:['Экскаватор',local('excavator')], yu:['Юла',local('top')], ya:['Яблоко',apple],
};
function card(g:Glyph):Card{
  const [word,src]=words[g.id]??[g.ch,apple];
  return {...g,kind:words[g.id]?'letters':'numbers',word,src,key:'primer-'+g.id};
}
export const primers={letters:LETTERS.map(card),numbers:DIGITS.map(card)};
export const cards=new Map([...primers.letters,...primers.numbers].map(c=>[c.key,c]));

const storage='anna.primer.v1';
export type Sheet={id:string;ink:number};
function read():Sheet[]{
  try {
    const data=JSON.parse(localStorage.getItem(storage)??'[]');
    if(Array.isArray(data))return data.filter(s=>s&&cards.has(s.id)&&Number.isInteger(s.ink)&&s.ink>=0&&s.ink<6);
  } catch { /* The book can still be filled in memory. */ }
  return [];
}
let album=read();
export const myCards=()=>album;
export function collectCard(id:string,ink:number){
  album=[{id,ink},...album.filter(s=>s.id!==id)];
  try{localStorage.setItem(storage,JSON.stringify(album))}catch{ /* Storage disabled. */ }
  return album;
}

export const colors=['#fa387e','#ff8825','#10bb91','#318aef','#a55aec','#fa387e'];
export const paintNames=['Розовый','Оранжевый','Зелёный','Синий','Сиреневый','Радуга'];
