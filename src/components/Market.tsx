import React,{useEffect,useRef,useState} from 'react';
import {Check,RotateCcw} from 'lucide-react';
import {type Good} from '../data/shopGoods';
import {type CharacterItem} from '../data/characters';
import {art,outside,useGift} from '../home/collection';
import {soundEngine as sound} from '../utils/soundEngine';
import {GestureHint,sparkleBurst,useStepHint} from './CookKit';
import {useCarry,type XY} from './useCarry';
import {HeroFace} from './PlayKit';
import {ReactionHero} from './ReactionHero';
import {pickReaction} from '../data/reactions';
import './market.css';

export type Travel=(mode:'shoplist'|'shopheroes'|'delivery'|'house')=>void;
type Target=React.RefObject<HTMLElement|null>;
export const units=(order:Good[],id:string)=>order.filter(g=>g.id===id).length;
export const kinds=(order:Good[])=>Array.from(new Set(order));
export function over(target:Target,point:XY,margin=24){
  const r=target.current?.getBoundingClientRect();
  return r&&point.x>=r.left-margin&&point.x<=r.right+margin&&point.y>=r.top-margin&&point.y<=r.bottom+margin;
}
export function sparkle(target:Target){
  const r=target.current?.getBoundingClientRect();
  if(r)sparkleBurst(r.left+r.width*.5,r.top+r.height*.33,13);
}
export function Shopper({hero,happy}:{hero:CharacterItem;happy:boolean}){
  const reaction=React.useMemo(()=>pickReaction('celebrate',hero.id),[hero.id]);
  return happy?<div className="mart-joy"><ReactionHero character={hero} runKey={hero.id} reaction={reaction}/></div>:
    <HeroFace hero={hero} emotion="curious" size="100%"/>;
}

export function Bill({order,cart}:{order:Good[];cart:Good[]}){
  return <div className="mart-bill" aria-label="Список покупок">
    {kinds(order).map(g=>{
      const n=units(order,g.id),have=units(cart,g.id);
      return <div key={g.id} data-want={g.id} data-count={n} data-have={have} data-filled={have===n}>
        <img src={g.src} alt={g.name}/><b>{n}</b>
        <span>{Array.from({length:n},(_,i)=><i key={i} data-lit={i<have}/>)}</span>
        {n===have&&<Check/>}
      </div>;
    })}
  </div>;
}
export function Goods({cart,take}:{cart:Good[];take?:(good:Good)=>void}){
  return <div className="mart-goods">{kinds(cart).map(g=>{
    const n=units(cart,g.id);
    return <button aria-label={'Вынуть '+g.name} key={g.id} disabled={!take} onClick={()=>take?.(g)}>
      <img key={n} src={g.src} alt=""/>{n>1&&<b>{n}</b>}
    </button>;
  })}</div>;
}

type ShelfProps={
  target:Target;extra?:Target;items:Good[];choose:(g:Good)=>void;correct:(g:Good)=>boolean;
  disabled?:boolean;progress:number;dim?:(g:Good)=>boolean;audio:boolean;
};
export function Shelf({target,extra,items,choose,correct,progress,disabled,dim,audio}:ShelfProps){
  const [wrong,shake]=useState('');
  const [hot,aim]=useState(false);
  const timer=useRef(0);
  const from=useRef<HTMLButtonElement>(null);
  const next=items.find(correct);
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  const inside=(p:XY)=>!!(over(target,p)||(extra&&over(extra,p)));
  const {carry,bind}=useCarry((i,p)=>{
    if(disabled||(p&&!inside(p)))return;
    const g=items[i];
    if(!g)return;
    if(correct(g)){
      sparkle(target);shake('');
    }else{
      shake(g.id);clearTimeout(timer.current);
      timer.current=window.setTimeout(()=>shake(''),430);
      sound.playGamePop(audio);
    }
    choose(g);
  },p=>aim(inside(p)));
  const help=useStepHint(String(progress)+wrong,3700,7900,!!next&&!carry&&!disabled);
  const held=carry&&items[carry.index];
  return <div className="mart-stock" data-aim={!!held&&hot} data-size={items.length}>
    {items.map((g,i)=><button type="button" ref={g===next?from:undefined} key={g.id} {...bind(i)}
      data-good={g.id} aria-label={g.name} data-held={held===g} data-dim={dim?.(g)}
      data-help={help&&g===next} data-wrong={wrong===g.id} disabled={disabled}>
      <img alt="" src={g.src}/>
    </button>)}
    {held&&<img className="mart-hand" alt="" src={held.src} style={{left:carry.x,top:carry.y}}/>}
    <GestureHint show={help} kind="drag" from={from} target={target} itemSrc={next?.src}/>
  </div>;
}
export function Finish({hero,cart,again,travel,ship,audio,mode}:{
  hero:CharacterItem;cart:Good[];again:()=>void;travel:Travel;ship?:()=>void;audio:boolean;mode:'delivery'|'shoplist'|'shopheroes';
}){
  useGift(true);
  useEffect(()=>{sound.playGameReward(audio)},[]);
  return <div className="mart-finish">
    <div className="mart-face"><Shopper happy hero={hero}/></div>
    <Goods cart={cart}/>
    <div className="mart-next">
      <button aria-label="Ещё раз" onClick={again}><RotateCcw/></button>
      {ship&&<button className="mart-main" aria-label="Доставить покупки" onClick={ship}><img src={outside('van')} alt=""/></button>}
      {mode!=='shoplist'&&<button aria-label="За покупками" onClick={()=>travel('shoplist')}><img src={outside('basket')} alt=""/></button>}
      {mode==='shoplist'&&<button aria-label="Стать продавцом" onClick={()=>travel('shopheroes')}><img src={outside('cash')} alt=""/></button>}
      <button className={mode==='delivery'?'mart-main':''} aria-label="Домик Анны" onClick={()=>travel('house')}><img src={art('house')} alt=""/></button>
    </div>
  </div>;
}
