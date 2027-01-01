import { CHARACTERS } from '../data/characters';

export const seasons = ['sun','rain','snow'] as const;
export type Weather = typeof seasons[number];
export const forecast = {
  sun: {name:'Солнечно', friends:['crab_sticker','starfish_sticker','turtle'], cover:'Ракушка'},
  rain: {name:'Дождик', friends:['duckling','frog_sticker','snail_sticker'], cover:'Капля'},
  snow: {name:'Снежок', friends:['penguin','snowman','owl_sticker'], cover:'Снежок'},
};
export const accessory = (id: string) => '/assets/items/accessories/'+id+'.webp';
export const star = '/assets/design/ui/star.webp';

export type Garment = {id:string; name:string; src:string; hue?:number};
const play = (id:string,name:string,hue?:number):Garment => ({
  id:hue ? id+'-'+hue : id,name,src:'/assets/items/play/'+id+'.webp',hue,
});
const extra = (id:string,name:string,hue?:number):Garment => ({
  id:hue ? id+'-'+hue : id,name,src:accessory(id),hue,
});
const group = (name:string,...items:Garment[]) => ({name,items});
const summer = group('Лёгкая одежда',play('dress','Лимонное платье'),play('tshirt','Голубая футболка'),
  play('dress','Розовое платье',282),play('tshirt','Зелёная футболка',270));
const shade = group('Панамка или кепка',extra('sun_hat','Панамка'),extra('cap_baseball','Кепка'),
  extra('sun_hat','Сиреневая панамка',222),extra('cap_baseball','Голубая кепка',201));
const glasses = group('Очки',extra('glasses_sun','Солнечные очки'),extra('glasses_sun','Розовые очки',280),
  extra('glasses_sun','Бирюзовые очки',128));
const boots = group('Сапожки',play('boots_yellow','Жёлтые сапожки'),play('boots_red','Сапожки в горошек'),
  play('boots_frog','Сапожки с лягушками'),play('boots_pink','Розовые сапожки'));
const raincoat = group('Дождевик',play('coat_yellow','Жёлтый дождевик'),play('coat_green','Зелёный дождевик'),
  play('coat_purple','Звёздный дождевик'));
const umbrella = group('Зонтик',play('umb_rainbow','Радужный зонтик'),play('umb_red','Зонтик в горошек'),
  play('umb_clear','Прозрачный зонтик'),play('umb_yellow','Жёлтый зонтик'));
const jumper = group('Свитер',play('sweater','Оранжевый свитер'),play('sweater','Голубой свитер',180),
  play('sweater','Малиновый свитер',310),play('sweater','Мятный свитер',126));
const woolly = group('Шапка',extra('beanie_pom','Полосатая шапка'),extra('hat_santa','Новогодний колпак'),
  extra('bear_hat','Шапка мишки'),play('hat','Сиреневая шапка'));
const scarf = group('Шарфик',extra('scarf','Красный шарфик'),extra('scarf','Синий шарфик',218),
  extra('scarf','Зелёный шарфик',140),extra('scarf','Сиреневый шарфик',270));

// Each step has its own layer. Even the two correct choices are interchangeable.
type Group = typeof summer;
const layer = (good:Group,a:Group,b:Group) => ({...good, others:[a,b]});
export const outfits = {
  sun: [layer(summer,jumper,raincoat),layer(shade,woolly,scarf),layer(glasses,boots,scarf)],
  rain: [layer(boots,glasses,scarf),layer(raincoat,jumper,summer),layer(umbrella,shade,woolly)],
  snow: [layer(jumper,raincoat,summer),layer(woolly,shade,glasses),layer(scarf,umbrella,glasses)],
};
export const wardrobe = new Map(Object.values(outfits).flatMap(steps=>steps.flatMap(s=>s.items)).map(item=>[item.id,item]));
function shuffled<T>(items:T[]) {
  const copy = items.slice();
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}
export function deal(weather:Weather) {
  return outfits[weather].map(({items,others}) =>
    shuffled([...shuffled(items).slice(0,2),...others.map(group=>shuffled(group.items)[0])]));
}

export type Snapshot = {hero:string; weather:Weather; clothes:string[]};
const storage = 'anna.walks.v1';
export function readAlbum():Snapshot[] {
  try {
    const saved:Snapshot[] = JSON.parse(localStorage.getItem(storage) ?? '[]');
    return saved.filter(p=>CHARACTERS.some(c=>c.id===p.hero) && seasons.includes(p.weather) &&
      Array.isArray(p.clothes) && p.clothes.length===3 &&
      outfits[p.weather].every((s,i)=>s.items.some(item=>item.id===p.clothes[i])));
  } catch {return []}
}
export function savePhoto(album:Snapshot[], photo:Snapshot) {
  // One look per friend and weather. Store only IDs, never screenshots.
  const next = [photo,...album.filter(p=>p.hero!==photo.hero || p.weather!==photo.weather)];
  try { localStorage.setItem(storage, JSON.stringify(next)); } catch { /* Session only */ }
  return next;
}
