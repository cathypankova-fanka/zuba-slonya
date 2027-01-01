import React,{useLayoutEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,Play,Star} from 'lucide-react';
import {MAP_MARKERS} from '../data/mapLayout';
import {art,club,hostOnArrival,localSpots,loft,rooms,useHome,type Spot} from './collection';
import {roomIcons,walls} from './Neighborhood';
import {nextDoor,sections,wing,type Wing} from './world';
import './panorama.css';

const hues=[0,-95,182,98,-35,26];
export function background(room:number,zone:number,night:boolean){
  return wing(room,zone)?.wall??(room===loft&&night?club('night'):walls[room]);
}

function Backdrop({src,paint,active}:{src:string;paint:number;active:boolean}){
  const [loaded,ready]=useState(false);
  return <>
    <img className="nest-wall" src={src} alt="" draggable={false} fetchPriority={active?'high':'low'}
      onLoad={()=>ready(true)} onError={()=>ready(true)} style={{filter:'hue-rotate('+hues[paint]+'deg)'}}/>
    {active&&!loaded&&<div className="nest-loading" role="status" aria-label="Открываем домик"><img src={art('house')} alt=""/></div>}
  </>;
}

type Visit=(room:number,zone:number)=>void;
type Props={
  visit:Visit;
  suppress:React.RefObject<boolean>;
  children:React.ReactNode;
  preview:(s:Spot)=>React.ReactNode;
  play:()=>void;
  open:()=>void;
  celebrate:number;
  busy:boolean;
};

// Only three scenes are mounted. The two neighbours are already painted
// when a finger starts moving and keep their keys at a boundary crossing.
export function Panorama({visit,suppress,children,preview,play,open,celebrate,busy}:Props){
  const state=useHome();
  const {room,zone=0}=state;
  const rail=useRef<HTMLDivElement>(null);
  const pan=useRef<{x:number;y:number;id:number;time:number;dx:number;locked:boolean}|null>(null);
  const offset=useRef(0);
  const previous=useRef({room,zone});
  function settle(dx:number){
    const row=rail.current!;
    row.style.transform='';
    row.getAnimations().forEach(a=>a.cancel());
    if(dx&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
      row.animate([{transform:'translate3d('+dx+'px,0,0)'},{transform:'translate3d(0,0,0)'}],
        {duration:Math.min(360,150+Math.abs(dx)/row.clientWidth*210),easing:'cubic-bezier(.2,.82,.22,1)'});
  }
  useLayoutEffect(()=>{
    const prev=previous.current;
    const step=[-1,1].find(d=>{
      const to=nextDoor(prev.room,prev.zone,d);
      return to.room===room&&to.zone===zone;
    });
    settle(step?offset.current+step*rail.current!.clientWidth:0);
    offset.current=0;
    previous.current={room,zone};pan.current=null;
  },[room,zone]);
  function start(e:React.PointerEvent){
    if(!e.isPrimary||e.button!==0||busy||suppress.current)return;
    pan.current={x:e.clientX,y:e.clientY,id:e.pointerId,time:e.timeStamp,dx:0,locked:false};
  }
  function move(e:React.PointerEvent){
    const p=pan.current;
    if(!p||e.pointerId!==p.id)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!p.locked){
      if(Math.hypot(dx,dy)<10)return;
      suppress.current=true;
      if(Math.abs(dy)>Math.abs(dx)*1.25){pan.current=null;return}
      p.locked=true;
      e.currentTarget.setPointerCapture(e.pointerId);
      rail.current!.getAnimations().forEach(a=>a.cancel());
    }
    const width=rail.current!.clientWidth;
    p.dx=Math.max(-width,Math.min(width,dx));
    rail.current!.style.transform='translate3d('+p.dx+'px,0,0)';
  }
  function release(e:React.PointerEvent,cancelled=false){
    const p=pan.current;
    if(!p||p.id!==e.pointerId)return;
    pan.current=null;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!cancelled&&Math.hypot(dx,dy)>10)suppress.current=true;
    const limit=Math.min(118,rail.current!.clientWidth*.2);
    const flick=Math.abs(dx)>32&&Math.abs(dx)>.35*(e.timeStamp-p.time);
    if(!cancelled&&(Math.abs(dx)>limit||flick)&&(p.locked||Math.abs(dx)>Math.abs(dy))){
      offset.current=p.dx;
      const to=nextDoor(room,zone,dx<0?1:-1);
      visit(to.room,to.zone);
    }else if(p.locked)settle(p.dx);
  }
  return <div className="world-view" onPointerDown={start} onPointerMove={move}
    onPointerUp={e=>release(e)} onPointerCancel={e=>release(e,true)}
    onLostPointerCapture={e=>{if(e.target===e.currentTarget)release(e,true)}}>
    <div className="world-rail" ref={rail}>
      {[-1,0,1].map(d=>{
        const to=nextDoor(room,zone,d),r=state.rooms[to.room];
        const w=wing(to.room,to.zone);
        const focus=d===0;
        const wall=background(to.room,to.zone,r.night);
        const host=hostOnArrival(state,to.room,to.zone);
        return <div key={to.room+':'+to.zone} className="world-panel" data-room={to.room} data-zone={to.zone}
          data-center={focus} data-dim={r.night&&(to.room!==loft||!!w)} aria-hidden={!focus} inert={!focus}
          style={{left:d*100+'%'}}>
          <Backdrop key={wall} active={focus} src={wall} paint={to.room===1&&w?(r.paint===1?0:r.paint===0?1:r.paint):r.paint}/>
          {w&&<Destination w={w} opened={state.owned.includes(w.toy.id)} play={play} open={open} celebrate={focus?celebrate:0}/>}
          {focus?children:<>{localSpots(r,to.zone).map(preview)}{host&&preview(host)}</>}
        </div>;
      })}
    </div>
  </div>;
}

function Destination({w,opened,play,open,celebrate}:{
  w:Wing;opened:boolean;play:()=>void;open:()=>void;celebrate:number;
}){
  const wrapping=['splash','roll'].includes(w.effect)?'blue':['grow','float'].includes(w.effect)?'green':'red';
  return <>
    <button className="world-game" aria-label={'Открыть — '+(MAP_MARKERS.find(m=>m.mode===w.mode)?.aria??w.name)} onClick={play}>
      <span><Play fill="white"/></span>
    </button>
    {!opened&&<button className="world-gift" aria-label={'Сюрприз — '+w.name} onClick={open}>
      <img alt="" src={'/assets/items/party/gift_'+wrapping+'.webp'}/><Star fill="#ffdb37"/>
    </button>}
    {!!celebrate&&<div className="world-reveal" key={celebrate} aria-hidden>
      <img src="/assets/items/party/gift_open.webp" alt=""/><img src={w.toy.src} alt=""/>
    </div>}
  </>;
}

export function Paths({visit,edge}:{visit:Visit;edge:number}){
  const {room,zone=0}=useHome();
  return <>
    {[-1,1].map(d=>{
      const to=nextDoor(room,zone,d);
      return <button key={d} className="world-arrow" data-side={d} data-edge={edge===d}
        aria-label={d<0?'Листать влево':'Листать вправо'} onClick={()=>visit(to.room,to.zone)}>
        {d<0?<ChevronLeft/>:<ChevronRight/>}
      </button>;
    })}
  </>;
}

export function Stops({visit,hide}:{visit:Visit;hide:boolean}){
  const {room,zone=0,owned}=useHome();
  return <div className="world-strip" data-hide={hide} role="group" aria-label="Прогулка">
      {sections.map(z=>{
        const w=wing(room,z);
        return <button key={z} aria-label={'На прогулку — '+(w?.name??rooms[room])} aria-pressed={z===zone} onClick={()=>visit(room,z)}>
          <img alt="" src={w?w.toy.src:roomIcons[room]}/>
          {w&&owned.includes(w.toy.id)&&<Star fill="#ffdf37"/>}
        </button>;
      })}
    </div>;
}
