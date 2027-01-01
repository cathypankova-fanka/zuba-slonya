import React,{useCallback,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ChevronRight} from 'lucide-react';
import {groups,ornaments,regular,toys,winter} from './tree';
import {useCarry,type XY} from '../components/useCarry';
import {soundEngine} from '../utils/soundEngine';

type Props={
  audio:boolean;
  opened:number;
  drop:(i:number,p?:XY)=>void;
  preview:(i:number,p?:XY)=>void;
  first:React.RefObject<HTMLButtonElement|null>;
};
export function OrnamentShelf({audio,opened,drop,preview,first}:Props){
  const row=useRef<HTMLDivElement>(null);
  const start=useRef({x:0,y:0,left:0,scrolling:false});
  const [tab,highlight]=useState(0);
  const length=regular+opened;
  const go=useCallback((x:number)=>{
    const el=row.current!;
    const size=el.scrollWidth/3;
    if(!size)return;
    const pos=(x%size+size)%size;
    el.scrollLeft=size+pos;
    // Keep the gesture hint anchored to a visible ornament even across a wrap.
    const index=Math.round(pos/size*length);
    const i=index%length;
    first.current=el.children[index===length?2:1]?.children[i] as HTMLButtonElement|null;
    highlight(groups.filter(([n])=>n<=i).length-1);
  },[first,length]);
  useLayoutEffect(()=>{
    const el=row.current!;
    const center=()=>go(opened?(length-1)*el.scrollWidth/(3*length):0);
    const ro=new ResizeObserver(center);
    ro.observe(el);
    center();
    return ()=>ro.disconnect();
  },[go,length,opened]);
  const {carry,bind}=useCarry((i,p)=>{
    preview(-1);
    if(!p||!start.current.scrolling)drop(i,p);
  });
  // A sideways swipe can turn into an upward drag without releasing the toy.
  function move(e:React.PointerEvent,index:number){
    const g=start.current;
    const dx=e.clientX-g.x,dy=e.clientY-g.y;
    if(!e.isPrimary||!e.currentTarget.hasPointerCapture(e.pointerId)||Math.hypot(dx,dy)<7)return;
    if(!carry)g.scrolling=Math.abs(dx)>Math.abs(dy)*1.25;
    if(g.scrolling&&dy<-24)g.scrolling=false;
    if(g.scrolling)go(g.left-dx);
    else preview(index,{x:e.clientX,y:e.clientY});
  }
  return <section className="fir-shelf" aria-label="Ёлочные игрушки">
    <nav data-gifts={opened>0}>{groups.filter(([i])=>i<length).map(([i,name],k)=><button key={i} aria-label={name} aria-pressed={tab===k}
      onClick={()=>{go(i*row.current!.scrollWidth/(3*length));soundEngine.playGameFlip(audio)}}>
      <img alt="" src={winter(ornaments[i])}/>
    </button>)}</nav>
    <div className="fir-scroll" ref={row} onWheel={e=>go(row.current!.scrollLeft+(e.deltaX||e.deltaY))}>
      {[-1,0,1].map(copy=><div key={copy} className="fir-row" aria-hidden={copy!==0||undefined}>
        {ornaments.slice(0,length).map((id,i)=><button key={id} {...bind(i)} aria-label={toys[id]} data-ornament={id}
          tabIndex={copy===0?0:-1}
          onPointerDownCapture={e=>{
            if(e.isPrimary)start.current={x:e.clientX,y:e.clientY,left:row.current!.scrollLeft,scrolling:false};
          }} onPointerMoveCapture={e=>move(e,i)} onPointerCancelCapture={()=>preview(-1)}
          onLostPointerCaptureCapture={()=>preview(-1)}>
          <img alt="" draggable={false} src={winter(id)}/>
        </button>)}
      </div>)}
    </div>
    <button className="fir-more" aria-label="Ещё игрушки" onClick={()=>{
      const el=row.current!;
      const w=el.scrollWidth/(length*3);
      go((Math.round(el.scrollLeft/w)+Math.max(1,Math.floor(el.clientWidth/w)))*w);
      soundEngine.playGameFlip(audio);
    }}><ChevronRight/></button>
    {carry&&!start.current.scrolling&&createPortal(<img className="fir-drag" alt="" src={winter(ornaments[carry.index])}
      style={{left:carry.x,top:carry.y}}/>,document.body)}
  </section>;
}
