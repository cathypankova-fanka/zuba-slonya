import { createContext } from 'react';
import type { AllGameMode } from '../data/kitchenData';

// Three illustrated invitations for each guest. Only finishing the activity earns a sticker.
const plans:Record<string,[AllGameMode,AllGameMode,AllGameMode]>={
  baby:['fruitart','face','lift'], aunt:['icecream','tshirt','weather'],
  dad:['burger','tshirt','puzzle'], mom:['cake','face','weather'],
  uncle:['pizza','weather','puzzle'], grandma:['cookies','tshirt','puzzle'],
  grandpa:['soup','tshirt','weather'], alex:['pasta','face','lift'],
  milo:['milkshake','tshirt','puzzle'], tim:['popcorn','weather','puzzle'],
  carolina:['pancakes','face','weather'], pipa:['skewers','face','puzzle'],
  letka:['drinks','tshirt','weather'], pyatnysh:['burger','face','weather'],
  luchik:['sandwich','tshirt','puzzle'], golubika:['fruitart','tshirt','weather'],
  unicorn:['cake','tshirt','puzzle'], bunny:['skewers','weather','puzzle'],
  dragon:['pizza','tshirt','weather'], fox:['pancakes','tshirt','lift'],
  bear:['cookies','face','lift'], owl:['drinks','face','puzzle'],
  lion:['popcorn','face','weather'], frog:['icecream','weather','puzzle'], cat:['milkshake','face','weather'],
};
export const wishes=(id:string)=>plans[id]??plans.baby;
export const DishMode=createContext<AllGameMode|null>(null);
const earned=new Set<string>();
const key=(id:string,mode:AllGameMode)=>'anna.guest.v1.'+id+'.'+mode;
export function hasSticker(id:string,mode:AllGameMode){
  if(earned.has(key(id,mode))) return true;
  try{return localStorage.getItem(key(id,mode))==='1'}catch{return false}
}
export function earnSticker(id:string,mode:AllGameMode|null){
  if(!mode||!wishes(id).includes(mode)||hasSticker(id,mode))return;
  earned.add(key(id,mode));
  try{localStorage.setItem(key(id,mode),'1')}catch{/* session only */}
  window.dispatchEvent(new CustomEvent('anna-sticker',{detail:{id,mode}}));
}
