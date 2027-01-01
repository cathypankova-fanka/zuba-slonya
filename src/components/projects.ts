// Cuts are in percentages of each original dollhouse sprite. Each path follows
// a real seam, so the finished object is also the one used in the palace.
type Piece = [name:string, path:string];
type Plan = {id:string; name:string; ratio:number; room:number; parts:Piece[]};
const box=(name:string,x:number,y:number,right:number,bottom:number):Piece=>
  [name,`${x},${y} ${right},${y} ${right},${bottom} ${x},${bottom}`];
export const plans:Plan[]=[
  {id:'bed',name:'Кровать',ratio:271/309,room:1,parts:[
    box('Корона',0,0,100,22),
    ['Изголовье','0,22 100,22 100,69 78,53 78,33 22,33 22,53 0,69'],
    box('Подушка',22,33,78,53),
    ['Одеяло','0,69 22,53 78,53 100,69 100,76 88,78 72,73 50,71 28,73 12,78 0,76'],
    ['Изножье','0,76 12,78 28,73 50,71 72,73 88,78 100,76 100,100 0,100'],
  ]},
  {id:'table',name:'Стол',ratio:292/170,room:2,parts:[
    ['Столешница','0,0 100,0 100,56 85,66 68,71 32,71 15,66 0,56'],
    ['Левая ножка','0,56 15,66 32,71 50,71 50,100 0,100'],
    ['Правая ножка','50,71 68,71 85,66 100,56 100,100 50,100'],
  ]},
  {id:'seat',name:'Стул',ratio:184/279,room:2,parts:[
    ['Спинка','0,0 100,0 100,51 76,48 24,48 0,51'],
    ['Сиденье','0,51 24,48 76,48 100,51 100,70 0,70'],
    ['Левая ножка','0,70 27,70 19,100 0,100'],
    ['Правая ножка','73,70 100,70 100,100 81,100'],
    ['Перекладина','27,70 73,70 81,100 19,100'],
  ]},
  {id:'closet',name:'Шкаф',ratio:237/296,room:1,parts:[
    ['Верхушка','0,0 100,0 100,23 89,23 75,14 63,14 50,20 37,14 25,14 11,23 0,23'],
    ['Левая дверца','0,23 11,23 25,14 37,14 50,20 50,86 0,86'],
    ['Правая дверца','50,20 63,14 75,14 89,23 100,23 100,86 50,86'],
    box('Подставка',0,86,100,100),
  ]},
  {id:'piano',name:'Рояль',ratio:277/278,room:3,parts:[
    box('Крышка',0,0,100,39),box('Панель с сердечком',0,39,100,54),
    box('Клавиши',0,54,100,72),box('Левая ножка',0,72,50,100),box('Правая ножка',50,72,100,100),
  ]},
  {id:'books',name:'Книжный шкаф',ratio:260/296,room:4,parts:[
    box('Крыша',0,0,100,25),box('Левая стенка',0,25,11,90),box('Правая стенка',89,25,100,90),
    box('Верхняя полка',11,25,89,61),box('Нижняя полка',11,61,89,90),box('Подставка',0,90,100,100),
  ]},
  {id:'sofa',name:'Диван',ratio:309/233,room:3,parts:[
    ['Спинка','0,0 100,0 100,43 86,39 77,47 23,47 14,39 0,43'],
    ['Левый подлокотник','0,43 14,39 23,47 18,55 18,82 0,82'],
    ['Правый подлокотник','100,43 86,39 77,47 82,55 82,82 100,82'],
    ['Подушки','23,47 77,47 82,55 82,82 18,82 18,55'],box('Основание',0,82,100,100),
  ]},
  {id:'drawers',name:'Комод',ratio:279/269,room:4,parts:[
    box('Крышка',0,0,100,16),box('Верхний ящик',0,16,100,40),
    box('Средний ящик',0,40,100,62),box('Нижний ящик',0,62,100,85),box('Ножки',0,85,100,100),
  ]},
];
export const paint=[0,68,158,240,312];
export type Finishes=Record<string,number>;
const key='anna.workshop.v1';
export function finishes():Finishes{
  try {
    const saved=JSON.parse(localStorage.getItem(key) || '{}');
    return Object.fromEntries(plans.filter(p=>paint.includes(saved?.[p.id])).map(p=>[p.id,saved[p.id]]));
  }catch{return {}}
}
export function saveFinish(id:string,hue:number){
  try{localStorage.setItem(key,JSON.stringify({...finishes(),[id]:hue}))}catch{/* optional */}
}
export const toolArt=(id:string)=>`/assets/workshop/${id}.webp`;
