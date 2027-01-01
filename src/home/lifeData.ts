// The four items on each pair of shelves belong to that cabinet. The other
// two slots are for things Anna brings from elsewhere. Keys are stable in saves.
const pieces={
  butterfly:['Бабочка','butterfly_blue'],sunflower:['Подсолнух','play/sunflower'],can:['Леечка','play/watering_can'],seed:['Семена','play/seed_packet'],
  hat:['Берет','beret','hat'],paint:['Радуга','rainbow'],star:['Звёздочка','star_sticker'],flower:['Роза','play/rose'],
  bunny:['Зайчик','bunny_sticker'],teddy:['Мишутка','play/teddy_happy'],ball:['Мячик','soccer_ball'],bus:['Пожарная машинка','fire_truck'],
  note:['Нотка','music_note'],guitar:['Гитара','guitar'],drum:['Барабан','drum'],earphones:['Наушники','headphones','hat'],
  mask:['Маска','mask_domino','eyes'],ears:['Ушки зайчика','bunny_ears','hat'],wand:['Волшебная палочка','magic_wand'],wizard:['Шляпа волшебника','wizard_hat','hat'],
  sleepy:['Сонный мишка','play/teddy_sleep'],moon:['Месяц','moon_sticker'],lamp:['Лампа','play/lamp_on'],blanket:['Одеяльце','play/blanket'],
  dress:['Платье','play/dress','suit'],crown:['Корона','crown','hat'],bow:['Бантик','bow','hat'],frog:['Шапка-лягушка','frog_hat','hat'],
  pj:['Пижама','play/pajamas','suit'],shoes:['Тапочки','play/slippers'],book:['Книжка','play/book'],bear:['Шапка с ушками','bear_hat','hat'],
  heart:['Очки-сердечки','glasses_heart','eyes'],cat:['Кошачьи очки','glasses_cat','eyes'],beads:['Бусы','necklace'],tiara:['Диадема','tiara','hat'],
  glasses:['Круглые очки','glasses_round','eyes'],dragon:['Дракончик','dragon_cute'],castle:['Замок','castle'],owl:['Совушка','owl_sticker'],
  whisk:['Венчик','play/whisk'],pin:['Скалка','play/rolling_pin'],cookie:['Печенье','play/cookie_hihi','eat'],bun:['Пончик','donut','eat'],
  tomato:['Помидор','soup2/tomato_whole','eat'],cheese:['Сыр','play/cheese_slice','eat'],pizza:['Кусочек пиццы','pizza','eat'],basil:['Базилик','play/basil'],
  milk:['Молоко','play/milk','eat'],berry:['Клубника','strawberry','eat'],grape:['Виноград','play/grape','eat'],juice:['Сок','drinks/recipes/juice_apple','eat'],
  spoon:['Ложка','play/spoon'],soup:['Миска','soup2/bowl'],chef:['Колпак повара','chef_hat','hat'],carrot:['Морковь','soup2/carrot_whole','eat'],
  ice:['Мороженое','icecream','eat'],cherry:['Вишня','cherry','eat'],wafer:['Вафля','icecream/garnishes/wafer','eat'],sprinkles:['Посыпка','icecream/garnishes/sprinkles'],
  rose:['Тюльпан','play/tulip'],daisy:['Ромашка','play/daisy'],bee:['Пчёлка','bee'],wreath:['Венок','flower_crown','hat'],
  duck:['Уточка','duckling'],boots:['Резиновые сапожки','play/boots_frog'],umbrella:['Зонтик','play/umb_rainbow'],fish:['Рыбка','fish'],
  spade:['Лопатка','play/shovel'],bucket:['Ведро','play/bucket'],bug:['Божья коровка','ladybug'],tractor:['Трактор','tractor'],
  apple:['Яблоко','play/fa_apple','eat'],banana:['Банан','banana','eat'],melon:['Арбуз','watermelon','eat'],orange:['Апельсин','orange_fruit','eat'],
  hammer:['Молоток','/workshop/hammer'],drill:['Дрель','/workshop/drill'],driver:['Шуруповёрт','/workshop/driver'],car:['Машинка','car'],
  bell:['Колокол','/rail/bell'],wagon:['Вагончик','/rail/wagon'],train:['Поезд','train'],ticket:['Билет','/rail/ticket'],
  zebra:['Зебра','zebra_sticker'],lion:['Львёнок','lion_sticker'],uni:['Единорожек','unicorn_face'],panda:['Панда','panda_sticker'],
  trophy:['Кубок','trophy'],cap:['Кепка','cap_baseball','hat'],bike:['Велосипед','bicycle'],balloon:['Шарик','balloon'],
  cloud:['Облачко','cloud_sticker'],blue:['Синий шар','party/balloon_blue'],red:['Красный шар','party/balloon_red'],yellow:['Жёлтый шар','party/balloon_yellow'],
  bear2:['Мишка','bear'],monkey:['Обезьянка','monkey_sticker'],party:['Праздничный колпак','party_hat','hat'],frog2:['Лягушка','frog_sticker'],
  shake:['Коктейль','drinks/recipes/cocktail_tropical','eat'],pine:['Ананас','pineapple','eat'],mint:['Мятный коктейль','drinks/recipes/cocktail_mint','eat'],
  boat:['Кораблик','sailboat'],crab:['Крабик','crab_sticker'],octo:['Осьминог','octopus'],whale:['Кит','whale'],
  shades:['Солнечные очки','glasses_sun','eyes'],sun:['Панамка','sun_hat','hat'],towel:['Полотенце','play/towel'],flamingo:['Фламинго','flamingo_sticker'],
  turtle:['Черепашка','turtle'],jelly:['Медуза','jellyfish_sticker'],horse:['Морской конёк','seahorse_sticker'],seaStar:['Морская звезда','starfish_sticker'],
  pirate:['Пиратская шляпа','pirate_hat','hat'],coin:['Монетка','/neighborhood/coin'],gem:['Изумруд','/fir/mint'],
  rocket:['Ракета','rocket'],planet:['Планета','planet'],ufo:['Летающая тарелка','ufo'],pixel:['Космические очки','glasses_pixel','eyes'],
  tea:['Ягодный чай','drinks/recipes/tea_berry','eat'],cake:['Торт','cake_slice','eat'],cupcake:['Кекс','cupcake','eat'],cup:['Чашечка','play/cup'],
  horn:['Дудочка','party/horn'],pop:['Хлопушка','party/popper'],lolly:['Леденец','lollipop','eat'],
  camera:['Фотоаппарат','camera'],unicorn:['Рог единорога','unicorn_horn','hat'],moustache:['Усы','mustache','eyes'],
  plane:['Самолёт','airplane_sticker'],heli:['Вертолёт','helicopter_sticker'],air:['Воздушный шар','hot_air_balloon'],scarf:['Шарф','scarf'],
  coat:['Пальто','play/coat_purple','suit'],shirt:['Свитер','play/sweater','suit'],tshirt:['Футболка','play/tshirt','suit'],raincoat:['Дождевик','play/coat_yellow','suit'],
  pancake:['Блинчик','play/pancake','eat'],potato:['Картошка','play/potato','eat'],bearCookie:['Пряник','play/cookie_bear','eat'],
} as const;
type Token=keyof typeof pieces;
type Action='water'|'paint'|'window'|'music'|'stage'|'sleep'|'dress'|'shine'|'read'|'cook'|'frost'|'grow'|'rain'|'door'|'market'|'tools'|'train'|'spin'|'float'|'jump'|'fish'|'sail'|'shell'|'space'|'party'|'photo';
type Design='heart'|'crown'|'cold'|'sunflower'|'circus'|'pirate'|'shell'|'hut'|'cake'|'pizza'|'tools'|'travel'|'bow'|'moon'|'paints'|'melody';
export const locker=(key:string)=>'/assets/lockers/'+key+'.webp';
function layout(key:string,style:Design,label:string,action:Action,items:Token[]){
  const contents=items.map((token,i)=>{
    const [name,path,use]=pieces[token];
    const src=(path.startsWith('/')?'/assets/'+path.slice(1):path.includes('/')?'/assets/items/'+path:'/assets/items/accessories/'+path)+'.webp';
    return {id:'plaything-'+key+'-'+i,token,name,src,use,box:key,group:'toys' as const,size:use==='eat'?13:16};
  });
  return {key,style,label,action,contents};
}
export type Cabinet=ReturnType<typeof layout>;
type Row=[Design,string,Action,Token[]];
const zones:Row[]=[
  ['sunflower','Фонтан','water',['butterfly','can','seed','flower']],
  ['paints','Рисовать на мольберте','paint',['hat','paint','daisy','star']],
  ['heart','Окно гостиной','window',['teddy','ball','bus','bunny']],
  ['melody','Играть на рояле','music',['note','guitar','drum','earphones']],
  ['circus','Открыть занавес','stage',['mask','ears','wand','wizard']],
  ['moon','Уложить мишку','sleep',['sleepy','moon','lamp','blanket']],
  ['crown','Открыть гардероб','dress',['dress','crown','bow','frog']],
  ['moon','Окно спальни','window',['pj','shoes','book','bear']],
  ['bow','Зажечь зеркало','shine',['heart','cat','beads','tiara']],
  ['hut','Листать сказку','read',['glasses','dragon','castle','owl']],
  ['cake','Взбить тесто','cook',['whisk','pin','cookie','bun']],
  ['pizza','Испечь пиццу','cook',['tomato','cheese','pizza','basil']],
  ['cold','Окно кухни','window',['milk','berry','grape','juice']],
  ['hut','Сварить суп','cook',['spoon','soup','chef','carrot']],
  ['cake','Украсить мороженое','frost',['ice','cherry','wafer','sprinkles']],
  ['sunflower','Вырастить цветы','grow',['rose','daisy','bee','wreath']],
  ['shell','Дождик над прудом','rain',['duck','boots','umbrella','fish']],
  ['hut','Открыть дверь','door',['spade','bucket','bug','tractor']],
  ['sunflower','Собрать фрукты','market',['apple','banana','melon','orange']],
  ['tools','Чинить машинку','tools',['hammer','drill','driver','car']],
  ['travel','Отправить поезд','train',['bell','wagon','train','ticket']],
  ['circus','Прокатить зверят','spin',['zebra','lion','uni','panda']],
  ['circus','Игра с мячом','jump',['trophy','cap','bike','ball']],
  ['shell','Пустить пузыри','water',['cloud','blue','red','yellow']],
  ['heart','Попрыгать в замке','jump',['bear2','monkey','party','frog2']],
  ['travel','Смешать коктейль','frost',['shake','pine','mint','orange']],
  ['pirate','Поймать рыбку','fish',['fish','boat','crab','octo']],
  ['shell','Позвать кита','sail',['shades','sun','towel','flamingo']],
  ['shell','Заглянуть в ракушку','shell',['turtle','jelly','horse','seaStar']],
  ['pirate','Найти клад','sail',['pirate','coin','gem','boat']],
  ['moon','Посмотреть в телескоп','space',['rocket','planet','ufo','pixel']],
  ['cake','Налить чай','cook',['tea','cake','cupcake','cup']],
  ['melody','Устроить праздник','party',['horn','pop','lolly','party']],
  ['bow','Сделать снимок в цветах','photo',['camera','unicorn','moustache','wreath']],
  ['travel','Отправить в полёт','float',['plane','heli','air','scarf']],
];
export const stations=zones.map((row,i)=>layout('zone'+i,...row));
export const stationFor=(room:number,zone=0)=>stations[room*5+zone+2];
export const furniture:Record<string,Cabinet>={
  closet:layout('closet','crown','Шкаф','dress',['dress','coat','bear','shirt']),
  drawers:layout('drawers','bow','Комод','dress',['tshirt','pj','ears','raincoat']),
  books:layout('books','hut','Книжный шкаф','read',['book','glasses','owl','wizard']),
  fridge:layout('fridge','cold','Холодильник','frost',['milk','carrot','berry','melon']),
  oven:layout('oven','pizza','Духовка','cook',['pizza','pancake','bearCookie','potato']),
  mirror:layout('mirror','bow','Туалетный столик','shine',['crown','cat','wand','wreath']),
  tent:layout('tent','circus','Палатка','party',['lamp','panda','blanket','teddy']),
  candy:layout('candy','cake','Автомат с конфетами','frost',['lolly','bun','ice','cherry']),
};
export const trinkets=[...stations,...Object.values(furniture)].flatMap(b=>b.contents);
export const thing=new Map(trinkets.map(t=>[t.id,t]));
export const pals=[
  ['slonya','Слоня','princess/helpers/slonya'],['zuba','Зуба','princess/helpers/zuba'],
  ['honey','Мишутка','items/play/teddy_happy'],['penguin','Пингвинёнок','items/accessories/penguin'],
  ['turtle','Черепашка','items/accessories/turtle'],['drako','Дракоша','items/accessories/dragon_cute'],
].map(([key,name,path])=>({id:'friend-pal-'+key,name,src:'/assets/'+path+'.webp',size:18,group:'friends' as const}));
export const isPal=(id:string)=>id.startsWith('friend-pal-');
