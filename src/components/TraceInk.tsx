import React,{useId,useMemo,useRef,useState} from 'react';
import {dotsFor} from '../data/glyphs';
import {colors,myCards,type Card} from '../data/primer';
import {soundEngine as sound} from '../utils/soundEngine';
import {GestureHint,sparkleBurst,useStepHint} from './CookKit';

type Point=[number,number];
const line=(points:Point[])=>points.map(p=>p.join(',')).join(' ');
const viewBox='-15 -22 130 180';

function Ink({strokes,paint}:{strokes:Point[][];paint:number}){
  const key='ink'+useId().replace(/[^a-zA-Z0-9]/g,'');
  const fill=paint===5?'url(#'+key+')':colors[paint];
  return <>
    {paint===5&&<defs><linearGradient id={key} gradientUnits="userSpaceOnUse" x1={34} x2={77} y1={0} y2={130}>
      {['#ff4979','#ff8a32','#ffbe00','#24ca91','#308eff','#ad51f5'].map((col,i)=>
        <stop key={col} offset={i*.2} stopColor={col}/>)}
    </linearGradient></defs>}
    {strokes.map((s,i)=>s.length===0?null:s.length===1?<circle key={i} cx={s[0][0]} cy={s[0][1]} r={7} fill={fill}/>:
      <polyline key={i} points={line(s)} stroke={fill} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={14}/>)}
  </>;
}

export function TracePrint({card,paint}:{card:Card;paint?:number}){
  const ink=paint??myCards().find(s=>s.id===card.key)?.ink??5;
  return <span className="abc-print" aria-hidden>
    <svg viewBox={viewBox}><Ink strokes={card.strokes} paint={ink}/></svg>
    <span data-count={card.kind==='numbers'}>
      {card.kind==='letters'?<img src={card.src} alt=""/>:Array.from({length:Number(card.ch)},(_,i)=>
        <img key={i} src={card.src} alt=""/>)}
      {card.ch==='0'&&<img src="/assets/items/play/basket.webp" alt=""/>}
    </span>
  </span>;
}

// Sample a fast swipe along the segment, in order, even when no pointer event
// happened near a dot. Only a touch on the current stroke can continue a line.
type Cursor={stroke:number;dot:number};
type Finger={id:number;last:Point};
const start={stroke:0,dot:0};
type Props={card:Card;paint:number;audio:boolean;done:boolean;covered:boolean;finish:()=>void};
export function TraceInk({card,paint,audio,done,covered,finish}:Props){
  const strokes=useMemo(()=>card.strokes.map(s=>dotsFor(s,14)),[card]);
  const cursor=useRef<Cursor>(start);
  const [shown,show]=useState(start);
  const hand=useRef<Finger|null>(null);
  const star=useRef<SVGCircleElement>(null);
  const hint=useStepHint(card.key+'-'+shown.stroke+'-'+shown.dot,2950,5900,!done&&!covered);
  const {stroke,dot}=shown;
  const next=strokes[stroke]?.[dot];
  const toward=strokes[stroke]?.[dot+1];
  function move(e:React.PointerEvent<SVGSVGElement>,initial=false){
    if(done||covered||!e.isPrimary||(!initial&&hand.current?.id!==e.pointerId))return;
    const svg=e.currentTarget;
    const ctm=svg.getScreenCTM();
    if(!ctm)return;
    const pos=new DOMPoint(e.clientX,e.clientY).matrixTransform(ctm.inverse());
    const here:Point=[pos.x,pos.y];
    if(initial){
      if(e.button!==0)return;
      svg.setPointerCapture(e.pointerId);
      hand.current={id:e.pointerId,last:here};
    }
    const finger=hand.current!;
    const [x,y]=finger.last;
    finger.last=here;
    let {stroke:s,dot:d}=cursor.current;
    const dots=strokes[s];
    if(!dots)return;
    const dx=here[0]-x,dy=here[1]-y;
    const steps=Math.max(1,Math.min(96,Math.ceil(Math.hypot(dx,dy)/4)));
    const radius=Math.min(19,Math.max(12,21/Math.hypot(ctm.a,ctm.b)));
    // A new stroke always starts at its green marker, never midway along a swipe.
    let moved=false;
    for(let i=d===0?steps:1;i<=steps&&d<dots.length;i++){
      const target=dots[d];
      if(Math.hypot(target[0]-x-dx*i/steps,target[1]-y-dy*i/steps)>radius)continue;
      moved=true;d++;
    }
    if(!moved)return;
    if(d===dots.length){
      s++;d=0;
      sparkleBurst(e.clientX,e.clientY,7);
    }
    cursor.current={stroke:s,dot:d};
    show(cursor.current);
    if(s===strokes.length){hand.current=null;finish()}
    else if(d===0)sound.playStickerChime(audio);
    else sound.playGamePop(audio,2+d%6);
  }
  const cancel=(e:React.PointerEvent)=>{
    if(hand.current?.id===e.pointerId)hand.current=null;
  };
  return <>
    <svg className="abc-drawing" viewBox={viewBox} aria-label={'Обвести '+card.ch}
      onPointerDown={e=>move(e,true)} onPointerMove={e=>move(e)}
      onPointerUp={e=>{move(e);cancel(e)}} onPointerCancel={cancel} onLostPointerCapture={cancel}>
      {!done&&<>
        {card.strokes.map((s,i)=>s.length>1&&<polyline key={i} points={line(s)}
          stroke="#e1dcf0" strokeWidth="15" fill="none" strokeLinecap="round" strokeLinejoin="round"/>)}
        {strokes.map((s,k)=>s.map(([x,y],j)=>(k>stroke||k===stroke&&j>=dot)&&
          <circle key={k+'-'+j} cx={x} cy={y} r={2.55} stroke="white" fill={k===stroke?'#aa99d6':'#c3b9dc'} strokeWidth={1.1}/>))}
      </>}
      <Ink paint={paint} strokes={done?card.strokes:strokes.map((s,i)=>i<stroke?card.strokes[i]:i===stroke?s.slice(0,dot):[])}/>
      {!done&&next&&<g transform={'translate('+next.join(' ')+')'} className="abc-dot">
        <circle r={12} fill="#52da89" opacity=".27"/>
        <circle ref={star} data-next={stroke+'-'+dot} r={9} fill="#16c882" stroke="white" strokeWidth={2}/>
        {toward?<path d="M-2 -4L2 0L-2 4" transform={'rotate('+Math.atan2(toward[1]-next[1],toward[0]-next[0])*180/Math.PI+')'}
          fill="none" stroke="white" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"/>:
          <circle r={3.1} fill="#fff"/>}
      </g>}
    </svg>
    <GestureHint show={hint} kind="tap" target={star} noRing/>
  </>;
}
