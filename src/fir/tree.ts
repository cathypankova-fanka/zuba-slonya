export const surprises=['snowman','penguin','kitty','dragon_cute','unicorn_face','duckling'] as const;
export const winter=(id:string)=>(surprises.some(name=>name===id)?'/assets/items/accessories/':'/assets/fir/')+id+'.webp';
export const toys={
  red:'Красный шар',blue:'Голубой шар',rose:'Розовый шар',gold:'Золотой шар',violet:'Сиреневый шар',
  bunny:'Зайка',bear:'Мишка',castle:'Розовый замок',heart:'Сердечко',bell:'Колокольчик',snow:'Снежинка',
  mint:'Изумруд',cane:'Леденец',ginger:'Пряничный человечек',sweet:'Карамелька',cake:'Пирожное',gift:'Подарочек',
  star:'Звезда',bow:'Бант',crown:'Корона',
  snowman:'Снеговик',penguin:'Пингвинёнок',kitty:'Котёнок',dragon_cute:'Дракончик',unicorn_face:'Единорожек',duckling:'Утёнок',
};
export type Toy=keyof typeof toys;
export const ornaments=Object.keys(toys) as Toy[];
export const topper=(toy:Toy)=>toy==='star'||toy==='bow'||toy==='crown';
export const regular=ornaments.length-surprises.length;
export const groups:[number,string][]=[[0,'Шарики'],[5,'Любимые игрушки'],[12,'Сладости'],[17,'Верхушки'],[regular,'Сюрпризы']];

// All coordinates are percentages of the cut-out. Slot zero is the treetop.
export const slots=[
  [50,1],[50,15],
  [38,26],[62,26],
  [30,37],[50,37],[70,37],
  [21,48],[40,48],[60,48],[79,48],
  [17,59],[33,59],[50,59],[67,59],[83,59],
  [11,71],[27,71],[42,71],[58,71],[73,71],[89,71],
];
const order=[5,12,9,2,15,17,6,19,3,7,13,1,16,10,20,4,8,11,14,18,21];
export type Tree={branches:(Toy|null)[]; garland:number; lights:boolean; won:boolean; opened:number};
export const emptyTree=():Tree=>({branches:slots.map(()=>null),garland:0,lights:false,won:false,opened:0});
export function branch(tree:Tree,toy:Toy,at?:{x:number;y:number}){
  if(topper(toy))return 0;
  if(!at)return order.find(i=>!tree.branches[i])??order[0];
  const distance=(i:number)=>Math.hypot((slots[i][0]-at.x)*.72,slots[i][1]-at.y);
  return order.reduce((near,i)=>distance(i)<distance(near)?i:near,order[0]);
}
export const countToys=(tree:Tree)=>tree.branches.slice(1).filter(Boolean).length;
export const complete=(tree:Tree)=>countToys(tree)>=5&&!!tree.branches[0]&&tree.lights;
const key='anna.fir.v1';
function read(){
  const blank=emptyTree();
  try{
    const t=JSON.parse(localStorage.getItem(key)??'null');
    if(!Array.isArray(t?.branches))return blank;
    blank.branches=slots.map((_,i)=>{
      const toy=t.branches[i];
      return ornaments.includes(toy)&&topper(toy)===(i===0)?toy:null;
    });
    if([0,1,2,3].includes(t.garland))blank.garland=t.garland;
    blank.lights=t.lights===true;
    blank.won=t.won===true;
    if(Number.isInteger(t.opened)&&t.opened>=0&&t.opened<=surprises.length)blank.opened=t.opened;
  }catch{/* Still playable with storage disabled. */}
  return blank;
}
let saved=read();
export const currentTree=()=>saved;
export function saveTree(t:Tree){
  saved=t;
  try{localStorage.setItem(key,JSON.stringify(t))}catch{/* Keep the tree for this session. */}
}
