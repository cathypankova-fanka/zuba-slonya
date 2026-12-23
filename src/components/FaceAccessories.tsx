import React from 'react';
import { LoopScroller, Plate } from './CookKit';
import {accessories,labels} from './Clothes';

import {ACC,accSrc,type Worn,type Accessory} from '../data/faceAccessories';
export {accSrc,type Slot,type Worn,type Accessory} from '../data/faceAccessories';

const extras:Record<string,string> = {
  mustache:'Усы',cat_whiskers:'Кошачьи усики',headphones:'Наушники',
  bowtie:'Бабочка на шею',necklace:'Ожерелье',scarf:'Шарф'
};
function name(id:string){
  for(const key of ['jewel','eyes','ears'] as const){
    const index=accessories[key].indexOf(id);
    if(index>=0)return labels[key][index];
  }
  return extras[id]??id;
}
// Show one piece of each type before the longer collections.
const featured=['crown','glasses_heart','earring_star','bow','necklace','cat_whiskers'];
const ordered=[...featured.map(id=>ACC.find(a=>a.id===id)!),...ACC.filter(a=>!featured.includes(a.id))];
export function FaceAccessories({worn,target,putOn}:{
  worn:Worn;target:React.RefObject<HTMLDivElement|null>;putOn:(a:Accessory)=>void
}){
  return <LoopScroller>{ordered.map(a=><Plate key={a.id} src={accSrc(a.id)} label={name(a.id)}
    selected={worn[a.slot]===a.id} onPick={()=>putOn(a)} target={target} onDrop={()=>putOn(a)}/>)}</LoopScroller>;
}
