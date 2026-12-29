import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Heart, Play, Star, X } from 'lucide-react';
import type { CharacterItem } from '../data/characters';
import type { AllGameMode } from '../data/kitchenData';
import { emotionUrl, hasEmotion } from '../data/emotionAssets';
import { hasSticker, wishes } from '../utils/wishes';
import { shirtOwners, useShirt } from '../utils/shirts';
import { playVoice, stopVoice } from '../utils/voice';
import './walk.css';

// Face frames in percent of each original portrait (left, top, width, height).
const frames: Record<string,number[]> = {
  unicorn:[9,11,82,63], bunny:[7,8,86,73], dragon:[12,7,76,59], fox:[8,7,84,71],
  bear:[8,14,84,55], owl:[10,16,80,51], lion:[6,10,88,68], frog:[6,15,88,67],
  cat:[9,10,82,57], baby:[3,4,94,75], aunt:[18,6,64,59], dad:[15,6,70,72],
  mom:[20,4,60,74], uncle:[26,6,48,60], grandma:[12,5,76,67], grandpa:[8,4,84,84],
  alex:[20,4,60,68], milo:[14,3,72,78], tim:[19,5,62,68], carolina:[7,8,86,67],
  pipa:[9,0,82,91], letka:[21,5,58,56], pyatnysh:[18,1,64,62],
  luchik:[15,4,70,62], golubika:[10,3,80,59],
};
const coats = ['#13b7e5','#a567fd','#ff548f','#ff9323','#12caaa'];

export function Doll({person}:{person:CharacterItem}){
  const [x,y,w,h]=frames[person.id]??[10,5,80,72];
  const shirt=useShirt(person.id);
  return <span className="walk-doll" aria-hidden="true" data-shirt={!!shirt} style={shirt&&{'--coat':shirt.color} as React.CSSProperties}>
    <i className="walk-leg"/><i className="walk-leg other"/>
    <i className="walk-arm"/><i className="walk-arm other"/>
    {shirt?<img className="walk-shirt" draggable={false} src={shirt.src} alt=""/>
      :<i className="walk-coat"><Heart fill="white" stroke="none"/></i>}
    <span className="walk-face" data-id={person.id}>
      <img draggable={false} src={person.imageSrc} alt="" style={{
        left:-100*x/w+'%', top:-100*y/h+'%', width:10000/w+'%', height:10000/h+'%'
      }}/>
    </span>
  </span>;
}

function lineup(people:CharacterItem[], companion:CharacterItem){
  const queue=people.filter(p=>p.id!==companion.id);
  for(let i=queue.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [queue[i],queue[j]]=[queue[j],queue[i]];
  }
  // Friends dressed by Anna come out first, leaving room for a new face.
  const owners=shirtOwners();
  const dressed=queue.filter(p=>owners.includes(p.id)).slice(0,3);
  const row=[...dressed,...queue.filter(p=>!dressed.includes(p))];
  row.splice(2,0,companion);
  return row;
}

// Prefer unfinished games. Neighbours suggest different kinds of activities.
function suggestion(friend:CharacterItem,slot:number,round:number){
  const goals=wishes(friend.id);
  const preferred=slot===2?round%goals.length:[0,1,0,2,0][slot];
  for(let n=0;n<goals.length;n++){
    const index=(preferred+n)%goals.length;
    if(!hasSticker(friend.id,goals[index]))return index;
  }
  return preferred;
}

type WalkProps={
  people:CharacterItem[];
  companion:CharacterItem;
  paused:boolean;
  sound:boolean;
  onTap:()=>void;
  onPlay:(person:CharacterItem,mode:AllGameMode)=>void;
  title:(mode:AllGameMode)=>string;
  icon:(props:{mode:AllGameMode})=>React.ReactNode;
};

export function TownWalk({people,companion,paused,sound,onTap,onPlay,title,icon:Icon}:WalkProps){
  const [queue,setQueue]=useState(()=>lineup(people,companion));
  const [visit,setVisit]=useState<{person:CharacterItem,index:number} | null>(null);
  const [turn,setTurn]=useState(0);
  const wave=[2,4,0,3,1][turn%5];
  const thought=useRef<HTMLSpanElement>(null);
  const street=useRef<HTMLElement>(null);
  // Measure only when an invitation appears or the screen rotates.
  useLayoutEffect(()=>{
    const hint=thought.current;
    const row=street.current;
    if(!hint||!row)return;
    const position=()=>{
      const guest=hint.parentElement!;
      const box=guest.getBoundingClientRect();
      let left=box.left, right=row.clientWidth-box.right;
      for(const other of row.children){
        if(other===guest)continue;
        const bounds=other.getBoundingClientRect();
        if(bounds.bottom<box.top||bounds.top>box.bottom)continue;
        // Allow for neighbours walking towards the invitation.
        const margin=row.clientWidth*.1;
        if(bounds.left>box.right)right=Math.min(right,bounds.left-box.right-margin);
        if(bounds.right<box.left)left=Math.min(left,box.left-bounds.right-margin);
      }
      hint.dataset.side=Math.max(left,right)<hint.offsetWidth+6?'above':left>right?'left':'right';
    };
    position();
    const observer=new ResizeObserver(position);
    observer.observe(row);
    return ()=>observer.disconnect();
  },[wave]);
  const swipe=useRef<number|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const frozen=paused||!!visit;
  const person=visit?.person;
  const shirt=useShirt(person?.id??'');
  useEffect(()=>{
    if(frozen)return;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const timer=window.setInterval(()=>{
      if(!document.hidden&&!reduced.matches&&!street.current?.querySelector('button:active'))setTurn(t=>t+1);
    },4100);
    return ()=>window.clearInterval(timer);
  },[frozen]);
  useEffect(()=>{
    const el=dialog.current;
    if(!person||!el)return;
    el.showModal();
    return ()=>el.close();
  },[person]);

  function meet(friend:CharacterItem,index:number){
    const goals=wishes(friend.id);
    onTap();
    setVisit({person:friend,index});
    playVoice('hero_'+friend.id,sound,undefined,'replace');
    playVoice('name_'+goals[index],sound);
  }
  function change(step:number){
    if(!visit)return;
    const goals=wishes(visit.person.id);
    const index=(visit.index+step+goals.length)%goals.length;
    setVisit({...visit,index});
    onTap();
    playVoice('name_'+goals[index],sound,undefined,'replace');
  }
  function dismiss(){
    if(sound)stopVoice();
    setVisit(null);
  }
  const mode=visit&&wishes(visit.person.id)[visit.index];
  return <>
    <section ref={street} className="town-walk" aria-label="На прогулке" data-paused={frozen}>
      {queue.slice(0,5).map((friend,i)=>{
        const index=suggestion(friend,i,Math.floor(turn/5));
        const game=wishes(friend.id)[index];
        return <button key={i} data-wave={wave===i} aria-description={title(game)} aria-label={'Позвать '+friend.name} style={{'--coat':coats[i]} as React.CSSProperties}
          onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
          onClick={()=>meet(friend,index)}
          onAnimationIteration={e=>{
            if(e.target!==e.currentTarget||i===2||frozen||e.currentTarget.matches(':focus-visible,:active'))return;
            setQueue(old=>{
              if(old.length<=5)return old;
              const next=old.slice();
              next.push(next[i]);
              next[i]=next.splice(5,1)[0];
              return next;
            });
          }}>
          <Doll key={friend.id} person={friend}/>
          {wave===i&&<span ref={thought} className="walk-thought" aria-hidden="true">
            <span className="town-game"><Icon mode={game}/></span>
          </span>}
        </button>;
      })}
    </section>
    {person&&mode&&<dialog className="walk-meet" ref={dialog} aria-label={'Желание — '+person.name}
      onCancel={dismiss} onClick={e=>{if(e.target===e.currentTarget)dismiss()}}>
      <div className="walk-card">
        <button aria-label="Закрыть" className="town-round walk-close" onClick={dismiss}><X/></button>
        <div className="walk-guest" data-shirt={!!shirt}>
          <button className="walk-portrait" aria-label={person.name} onClick={()=>playVoice('hero_'+person.id,sound,undefined,'replace')}>
            <img alt="" src={hasEmotion(person.id,'joy')?emotionUrl(person.id,'joy'):person.imageSrc}/>
          </button>
          {shirt&&<img className="walk-worn" alt="" draggable={false} src={shirt.src}/>}
        </div>
        <div className="walk-bubble"
          onPointerDown={e=>{swipe.current=e.clientX;e.target instanceof Element&&e.target.setPointerCapture(e.pointerId)}}
          onPointerCancel={()=>{swipe.current=null}}
          onPointerUp={e=>{
            if(swipe.current===null)return;
            const distance=e.clientX-swipe.current;
            if(Math.abs(distance)>38)change(distance<0?1:-1);
            else swipe.current=null;
          }}
          onClickCapture={e=>{
            if(swipe.current!==null&&e.detail)e.stopPropagation();
            swipe.current=null;
          }}>
          <button className="town-round" aria-label="Предыдущее желание" onClick={()=>change(-1)}><ChevronLeft/></button>
          <button className="walk-start" aria-label={'Играть вместе — '+title(mode)}
            onClick={()=>{dismiss();onPlay(person,mode)}}>
            <span className="town-game" key={mode}><Icon mode={mode}/></span>
            <Play fill="white"/>
          </button>
          <button className="town-round" aria-label="Следующее желание" onClick={()=>change(1)}><ChevronRight/></button>
          <div className="walk-stars">
            {wishes(person.id).map((goal,i)=><button key={goal} className="town-game"
              aria-pressed={mode===goal} aria-label={title(goal)+(hasSticker(person.id,goal)?' — получена звезда':'')}
              onClick={()=>change(i-visit.index)}>
              <Icon mode={goal}/>
              {hasSticker(person.id,goal)&&<Star fill="#ffcd24"/>}
            </button>)}
          </div>
        </div>
      </div>
    </dialog>}
  </>;
}
