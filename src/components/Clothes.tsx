import React from 'react';

export const sections={dress:'Платья',top:'Кофточки',bottom:'Юбки и брюки',shoes:'Туфельки',jewel:'Украшения',ears:'Серьги',eyes:'Очки',hand:'В ручку',wings:'Крылья'};
export type Kind=keyof typeof sections;
export const hats=['crown','tiara','flower_crown','bow','unicorn_horn','hairclip_star','hat_crown_flower','hairclip_heart','bunny_ears','beret','sun_hat','hat_santa','wizard_hat','chef_hat','cowboy_hat','frog_hat','bear_hat','party_hat','beanie_pom','cap_baseball','pirate_hat','hat_grad','hat_viking'];
export const accessories={
  jewel:hats,
  ears:['earring_heart','earring_gem','earring_moon','earring_star','earring_flower','earring_butterfly','earring_cherry','earring_hoop'],
  eyes:['glasses_heart','glasses_cat','glasses_rainbow','glasses_round','glasses_sun','mask_domino','glasses_pixel','glasses'],
  hand:['magic_wand','bear','kitty','puppy','balloon','duckling','dragon_cute','unicorn_face','camera','gift','lollipop','icecream','penguin','guitar','butterfly_blue','flower_sticker','heart_sticker','cupcake','rainbow','sailboat','whale','dino','octopus','turtle','flamingo_sticker','ladybug','rocket','cherry','snowman']
};
export const labels:Record<Kind,string[]>={
  dress:['Розовое платье','Звёздное платье','Голубое платье','Ромашки','Пчёлки','Радужное платье','Клубничка','Морская жемчужина','Лунная ночь','Тыковка','Божья коровка','Зимняя сказка','Изумруд','Бабочка','Сакура','Лимонад','Рождество','Единорог','Кондитер','Капитан','Пиратка','Ветеринар','Космонавт','Ковбой','Лебединое озеро','Волшебница','Фея листвы','Шмель','Королевский парад','Зимний праздник'],
  top:['Толстовка с зайчиком','Джинсовая куртка','Кружевная блузка','Морячка','Футболка с ромашкой','Свитер со снежинкой','Футболка с единорогом','Лесная фея'],
  bottom:['Джинсы','Балетная пачка','Хвост русалки','Юбка в клетку','Шорты с бантом','Юбка с ромашками','Розовые штанишки','Джинсовая юбка'],
  shoes:['Розовые туфельки','Фиолетовые туфельки','Синие туфельки','Мятные туфельки','Золотые туфельки','Сиреневые туфельки','Красные башмачки','Зимние сапожки','Сиреневые балетки','Сапожки-утята','Бирюзовые кеды','Тапочки-зайчики','Босоножки','Сапоги со звёздами','Ролики','Жемчужные туфельки','Туфельки с божьей коровкой','Кеды с крылышками'],
  jewel:['Корона','Диадема','Венок','Бантик','Рог единорога','Заколка','Цветочная корона','Заколка-сердечко','Ушки зайчика','Берет','Панама','Новогодний колпак','Шляпа волшебницы','Колпак повара','Шляпа ковбоя','Лягушонок','Шапка мишки','Праздничный колпак','Шапка с помпоном','Кепка','Пиратская шляпа','Шапочка выпускницы','Шлем','Снять головной убор'],
  ears:['Сердечки','Кристаллы','Месяцы','Звёздочки','Цветочки','Бабочки','Вишенки','Колечки','Снять серьги'],
  eyes:['Очки с сердечками','Кошачьи очки','Радужные очки','Круглые очки','Солнечные очки','Карнавальная маска','Пиксельные очки','Классические очки','Снять очки'],
  hand:['Волшебная палочка','Мишка','Котёнок','Щенок','Шарик','Утёнок','Дракончик','Пони','Фотоаппарат','Подарок','Леденец','Мороженое','Пингвин','Гитара','Голубая бабочка','Цветок','Сердце','Кекс','Радуга','Кораблик','Китёнок','Динозаврик','Осьминог','Черепашка','Фламинго','Жучок','Ракета','Вишня','Снеговик','Освободить ручку'],
  wings:['Крылья бабочки','Ледяные крылья','Сиреневые крылья','Солнечные крылья','Мятные крылья','Снять крылья']
};
export const asset=(name:string)=>`/assets/items/accessories/${name}.webp`;

// Each atlas is loaded once. SVG viewports crop individual garments without extra requests.
export function Garment({sheet,id,fit=false}:{sheet:'costumes'|'gala'|'separates'|'shoes';id:number;fit?:boolean}){
  const [cols,rows,w,h]=sheet==='gala'||sheet==='costumes'?[4,3,362,362]:sheet==='shoes'?[3,4,384,192]:[4,4,313.5,313.5];
  return <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio={fit?'none':'xMidYMid meet'}>
    <svg width={w} height={h} overflow="hidden">
      <image href={`/assets/wardrobe/${sheet}.webp`} width={w*cols} height={h*rows} x={-(id%cols)*w} y={-Math.floor(id/cols)*h}/>
    </svg>
  </svg>;
}
