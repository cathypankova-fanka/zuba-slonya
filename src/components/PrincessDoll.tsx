import {ACC, type Worn} from '../data/faceAccessories';
import React from 'react';
import { PaintLayer, brushes, type Mark } from './Makeup';
import { accessories,asset,Garment,labels,Kind } from './Clothes';
import { FairyWings } from './FairyWings';

export const passengerContext = React.createContext<number | null>(null);
export const princesses = ['Хи-Хи', 'Вау', 'Пиу', 'Ой'];

export const colors = ['#e72e7f', '#9556da', '#2c90ec', '#20b69c', '#f69416', '#ed7ccd'];
export type Outfit = {dress:number;shoes:number;jewel:number;separate?:boolean;marks?:Mark[];extras?:Worn} & Partial<Record<Kind,number>>;
export const wardrobeKey = 'anna.wardrobe.v1';
export function readOutfits():Outfit[]{
  let saved:Outfit[]=[];
  try{saved=JSON.parse(localStorage.getItem(wardrobeKey)??'[]')}catch{/* use defaults */}
  return princesses.map((_,i)=>{
    const old=saved?.[i];
    const valid=(k:Kind,fallback:number)=>{
      const v=old?.[k];
      return v!==undefined&&Number.isInteger(v)&&v>=0&&v<labels[k].length?v:fallback;
    };
    return {
      dress:valid('dress',i),shoes:valid('shoes',i),jewel:valid('jewel',[3,1,0,2][i]),
      bag:valid('bag',16),wings:valid('wings',5),top:valid('top',0),bottom:valid('bottom',1),separate:old?.separate===true,
      ears:valid('ears',accessories.ears.length),eyes:valid('eyes',accessories.eyes.length),hand:valid('hand',accessories.hand.length),
      extras:Object.fromEntries(ACC.filter(a=>old?.extras?.[a.slot]===a.id).map(a=>[a.slot,a.id])),
      marks:Array.isArray(old?.marks)?old.marks.slice(-80).filter(m=>
        brushes.includes(m?.tool)&&/^#[0-9a-f]{6}$/i.test(m.color)&&Array.isArray(m.points)&&m.points.length>0&&m.points.length<=320&&
        m.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))):[]
    };
  });
}
export function tryOn(o:Outfit,kind:Kind,id:number):Outfit{
  return {...o,[kind]:id,extras:kind==='jewel'?{...o.extras,hat:undefined,clip:undefined}:o.extras,separate:kind==='dress'?false:kind==='top'||kind==='bottom'?true:o.separate};
}

// Custom head bounds keep the chin and hairline aligned even with a side ponytail.
const faces = [
  [14, 53, 597, 524, 331, 566],
  [614, 77, 623, 500, 934, 538],
  [10, 627, 569, 578, 362, 1150],
  [583, 618, 666, 573, 929, 1149],
];
export function Face({ id }: { id: number }) {
  const [x,y,w,h] = faces[id];
  return <svg viewBox={[x,y,w,h].join(' ')} width="100%" height="100%" overflow="hidden">
    <image href="/assets/wardrobe/heads.webp" width="1254" height="1254" />
  </svg>;
}
export function Dress({ id }: { id: number }) {
  if(id>=18)return <Garment sheet="costumes" id={id-18}/>;
  if(id>=6)return <Garment sheet="gala" id={id-6}/>;
  return <svg viewBox="0 0 512 512" width="100%" height="100%">
    <svg width="512" height="512" overflow="hidden">
      <image href="/assets/wardrobe/dresses.webp" x={-(id % 3) * 512} y={id < 3 ? 0 : -512} width="1536" height="1024" />
    </svg>
  </svg>;
}

export function Slippers({ id }: { id: number }) {
  const uid = React.useId().replace(/:/g,'');
  if(id>=6)return <Garment sheet="shoes" id={id-6}/>;
  return <svg viewBox="0 0 174 76" width="100%" height="100%">
    <defs>
      <radialGradient id={uid} cx=".38" cy=".2" r=".86">
        <stop stopColor="#fff"/><stop offset=".46" stopColor={colors[id]}/><stop offset="1" stopColor={id === 3 ? '#06646b' : '#87275a'}/>
      </radialGradient>
    </defs>
    {[false,true].map(flip => <g key={String(flip)} transform={flip ? 'translate(174 0) scale(-1 1)' : undefined}>
      <path d="M32 17Q48 31 73 17L76 54Q76 68 39 69Q6 68 4 57Q1 39 32 17Z" fill={`url(#${uid})`} stroke={colors[id]} strokeWidth="2"/>
      <path d="M32 12Q52 20 73 11" fill="none" stroke={colors[id]} strokeWidth="9" strokeLinecap="round"/>
      <path d="M10 58Q34 67 70 58" fill="none" stroke="#ffcd73" strokeWidth="4" strokeLinecap="round"/>
      <path d="M35 32Q24 19 18 26Q15 36 24 43L35 38L46 43Q55 35 51 24Q44 19 35 32" fill="#ffdd86" stroke="#df9138" strokeWidth="2"/>
      <circle cx="35" cy="34" r="6" fill="#fff9cb"/>
    </g>)}
  </svg>;
}
const jewelBoxes = [[136,5,129,95],[117,34,166,92],[96,39,208,99],[222,62,90,64],[160,0,80,113],[247,85,58,50],
  [111,4,178,121],[244,75,65,57],[108,0,184,114],[96,2,208,112],[64,0,272,122],
  [105,0,190,126],[99,0,202,125],[110,0,180,118],[75,0,250,124],[106,0,188,128],
  [100,0,200,125],[130,0,140,109],[108,0,184,132],[91,0,218,122],[80,0,240,129],
  [83,0,234,119],[72,0,256,124]];
export function PrincessDoll({ id, outfit, hideJewel = false, closeup = false, styling=false }: { styling?:boolean; closeup?: boolean; id: number; outfit: Outfit; hideJewel?: boolean }) {
  const uid = React.useId().replace(/:/g,'');
  const [x,y,w,h,cx,cy] = faces[id];
  const [jx,jy,jw,jh] = jewelBoxes[outfit.jewel]??[0,0,0,0];
  const {bottom=1,top=0,ears=8,eyes=8,bag=16,hand=29}=outfit;
  const [bw,bh]=[[173,203],[254,154],[266,194],[224,165],[181,141],[246,157],[185,184],[211,162],
    [255,157],[228,157],[183,142],[225,156],[175,205],[186,204],[163,208],[183,207],
    [247,166],[234,159],[242,162],[183,139],[177,203],[182,202],[237,168],[251,160]][bottom];
  const shoeH=outfit.shoes<6?76:94;
  const footwear=<svg x={outfit.shoes<6?113:106} y={588-shoeH} width={outfit.shoes<6?174:188} height={shoeH}><Slippers id={outfit.shoes}/></svg>;
  const scale = id === 1 ? .47 : .445;
  return <svg viewBox={closeup ? "30 0 340 306" : "0 0 400 600"} height="100%" width="100%" aria-hidden="true">
    <defs>
      <linearGradient id={uid}>
        <stop stopColor="#e98d68"/><stop offset=".35" stopColor="#ffd5ab"/><stop offset=".66" stopColor="#ffbe92"/><stop offset="1" stopColor="#db7553"/>
      </linearGradient>
    </defs>
    {!closeup&&outfit.wings!==undefined&&outfit.wings<5&&<svg x="0" y="185" width="400" height="270" className="fairy-wings"><FairyWings id={outfit.wings}/></svg>}
    <ellipse cx="200" cy="579" rx="98" ry="12" fill="#8a3d5026"/>
    {[false,true].map(flip => <g key={String(flip)} transform={flip ? 'translate(400 0) scale(-1 1)' : undefined} fill={`url(#${uid})`}>
      <rect x="144" y="448" width="42" height="110" rx="20"/>
      <path className={flip?'doll-arm':undefined} d="M157 280Q140 328 91 366C88 380 73 387 71 376C59 379 55 370 58 365C49 358 59 351 69 350Q60 337 69 336L82 341Q107 311 125 272Z"/>
    </g>)}
    <rect x="171" y="225" width="58" height="68" rx="20" fill="#f3a47e"/>
    {outfit.separate?<g>
      <rect x="142" y="328" width="116" height="132" rx="33" fill="#ffb5ce"/>
      <svg x={200-bw/2} y="350" width={bw} height={bh}><Garment sheet={bottom>=8?'skirts':'separates'} id={bottom>=8?bottom-8:bottom+8} fit/></svg>
      <svg x="99" y={top===8||top===15?204:top<4?220:228} width="202" height="176"><Garment sheet={top>=8?'tops':'separates'} id={top>=8?top-8:top} fit/></svg>
      {footwear}
    </g>:<>
      {footwear}
      <svg x={outfit.dress<6&&outfit.dress%3===0?59:63} y={outfit.dress<6?246:229} width="274" height="274"><Dress id={outfit.dress}/></svg>
    </>}
    <svg x={200-(cx-x)*scale} y={265-(cy-y)*scale} width={w*scale} height={h*scale}><Face id={id}/></svg>
    {outfit.marks?.length ? <PaintLayer id={id} marks={outfit.marks}/> : null}
    {outfit.extras?.neck&&<image href={asset(outfit.extras.neck)} x="142" y="248" width="116" height="62"/>}
    {!hideJewel&&outfit.extras?.hat==='headphones'&&<image href={asset('headphones')} x="62" y="26" width="276" height="200"/>}
    {!hideJewel&&!outfit.extras?.hat&&accessories.jewel[outfit.jewel]&&<image href={asset(accessories.jewel[outfit.jewel])} x={jx} y={jy} width={jw} height={jh}/>}
    {accessories.ears[ears]&&[107,293].map(x=><image key={x} href={asset(accessories.ears[ears])} x={x-17} y="217" width="34" height="48"/>)}
    {outfit.extras?.clip&&<image href={asset(outfit.extras.clip)} x="249" y="70" width="63" height="58"/>}
    {outfit.extras?.nose&&<image href={asset(outfit.extras.nose)} x="145" y="199" width="110" height="38"/>}
    {(!closeup||styling)&&accessories.eyes[eyes]&&<image href={asset(accessories.eyes[eyes])} x="117" y="148" width="166" height="84"/>}
    {!closeup&&bag<16&&<svg x="12" y="346" width="118" height="124"><Garment sheet="bags" id={bag}/></svg>}
    {!closeup&&accessories.hand[hand]&&<image href={asset(accessories.hand[hand])} x="275" y={hand===0?258:336} width="122" height="126"/>}
  </svg>;
}
