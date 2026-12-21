import React, { useContext, useState } from 'react';
import { BookOpen, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { passengerContext, PrincessDoll, readOutfits } from './PrincessDoll';
import { CharacterItem } from '../data/characters';
import { soundEngine } from '../utils/soundEngine';
import './cafe.css';

export const cycleGuest = React.createContext<()=>void>(()=>{});

export function CafeMenu({character,soundEnabled,children,className}:{
  character: CharacterItem; soundEnabled:boolean; children:React.ReactElement[]; className:string;
}) {
  const guest=useContext(passengerContext);
  const cycle=useContext(cycleGuest);
  const [outfits]=useState(readOutfits);
  const [book,setBook]=useState(false);
  const [index,setIndex]=useState(()=>Math.floor(Math.random()*children.length));
  const card=React.useRef<HTMLDivElement>(null);
  const swipe=React.useRef<{id:number;x:number;y:number}|null>(null);
  const turn=(d:number)=>{
    soundEngine.playGameFlip(soundEnabled);
    setIndex(i=>(i+children.length+d)%children.length);
  };
  if(book) return <div className="cafe-book">
    <button className="cafe-control" aria-label="Вернуться к гостю" onClick={()=>setBook(false)}><ChevronLeft/></button>
    <div className={className}>{children}</div>
  </div>;
  return <div className="cafe-menu">
    <button className="cafe-guest" key={guest??'friend'} aria-label="Другой гость" onClick={()=>{cycle();turn(1)}}>
      {guest===null ? <img className="cafe-friend" src={character.imageSrc} alt={character.name} draggable={false}/> :
        <PrincessDoll id={guest} outfit={outfits[guest]} closeup/>}
    </button>
    <div className="cafe-card" key={index} ref={card}
      onDragStart={e=>e.preventDefault()}
      onPointerDown={e=>{
        if(!e.isPrimary)return;
        swipe.current={id:e.pointerId,x:e.clientX,y:e.clientY};
        (e.target as Element).setPointerCapture(e.pointerId);
      }}
      onPointerMove={e=>{
        const start=swipe.current;
        if(!start||start.id!==e.pointerId)return;
        e.currentTarget.style.setProperty('--swipe',Math.max(-70,Math.min(70,(e.clientX-start.x)*.55))+'px');
      }}
      onPointerCancel={e=>{swipe.current=null;e.currentTarget.style.removeProperty('--swipe')}}
      onPointerUp={e=>{
        const start=swipe.current;
        if(!start||start.id!==e.pointerId)return;
        swipe.current=null;
        e.currentTarget.style.removeProperty('--swipe');
        const dx=e.clientX-start.x;
        if(Math.abs(dx)>Math.max(32,Math.abs(e.clientY-start.y)))turn(dx<0?1:-1);
      }}>{children[index]}</div>
    <div className="cafe-tools">
      <button className="cafe-control" aria-label="Книга рецептов" onClick={()=>{soundEngine.playGameFlip(soundEnabled);setBook(true)}}><BookOpen/></button>
      <button className="cafe-control" aria-label="Предыдущий рецепт" onClick={()=>turn(-1)}><ChevronLeft/></button>
      <button className="cafe-control cafe-accept" aria-label="Принять заказ" onClick={()=>card.current?.querySelector('button')?.click()}><Check/></button>
      <button className="cafe-control" aria-label="Следующий рецепт" onClick={()=>turn(1)}><ChevronRight/></button>
    </div>
  </div>;
}
