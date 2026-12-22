import React,{useEffect,useRef,useState} from 'react';
import {CircleOff} from 'lucide-react';
import {Kind,labels,accessories,asset,Garment} from './Clothes';
import {Dress,Slippers} from './PrincessDoll';
import {FairyWings} from './FairyWings';

export function Piece({kind,id}:{kind:Kind;id:number}){
  if(kind==='dress')return <Dress id={id}/>;
  if(kind==='shoes')return <Slippers id={id}/>;
  if(kind==='top'||kind==='bottom')return id>=8?<Garment sheet={kind==='top'?'tops':'skirts'} id={id-8}/>:<Garment sheet="separates" id={id+(kind==='bottom'?8:0)}/>;
  if(id===labels[kind].length-1)return <CircleOff color="#c98871" size="60%" className="m-auto"/>;
  if(kind==='bag')return <Garment sheet="bags" id={id}/>;
  if(kind==='wings')return <FairyWings id={id}/>;
  return <img src={asset(accessories[kind][id])} alt="" draggable={false}/>;
}
export type Grab={id:number;x:number;y:number};
type Props={
  kind:Kind;selected:number;wear:(id:number)=>void;aim:(g:Grab|null)=>boolean;
  suggest:React.RefObject<HTMLButtonElement|null>;
};
type Motion=Grab&{pointer:number;axis:number;speed:number;time:number;mode:'pending'|'scroll'|'carry'};

// Position is in rows (landscape) or columns (portrait). Keep pointer capture
// on the stationary frame so recycling offscreen cells never drops a gesture.
export function ClothesRail({kind,selected,wear,aim,suggest}:Props){
  const rail=useRef<HTMLDivElement>(null);
  const motion=useRef<Motion|null>(null);
  const frame=useRef(0);
  const [horizontal,setHorizontal]=useState(()=>matchMedia('(orientation:portrait)').matches);
  const stride=horizontal?2:3;
  const count=labels[kind].length;
  const span=horizontal?3.15:2.16;
  const [offset,setOffset]=useState(()=>{
    const featured=(kind==='dress'||kind==='shoes')&&selected<6?6:(kind==='top'||kind==='bottom')&&selected<8?8:selected;
    return Math.floor((featured<0||((kind==='bag'||kind==='wings'||kind in accessories)&&featured===count-1)?0:featured)/stride);
  });
  const size=()=> (horizontal?rail.current!.clientWidth:rail.current!.clientHeight)/span;
  const shift=(amount:number)=>setOffset(v=>(v+amount+count*100)%count);
  useEffect(()=>{
    const mq=matchMedia('(orientation:portrait)');
    function resize(){
      cancelAnimationFrame(frame.current);
      motion.current=null;aim(null);setHorizontal(mq.matches);
    }
    mq.addEventListener('change',resize);
    return ()=>{mq.removeEventListener('change',resize);cancelAnimationFrame(frame.current)};
  },[]);
  const release=()=>{motion.current=null;aim(null)};
  function move(e:React.PointerEvent){
    const s=motion.current;
    if(!s||s.pointer!==e.pointerId)return;
    const dx=e.clientX-s.x,dy=e.clientY-s.y;
    if(s.mode==='pending'){
      if(Math.hypot(dx,dy)<8)return;
      s.mode=(horizontal?-dy>Math.abs(dx)*.56:-dx>Math.abs(dy)*.52)?'carry':'scroll';
    }
    if(s.mode==='scroll'){
      const box=rail.current!.getBoundingClientRect();
      if(horizontal?e.clientY<box.top-20:e.clientX<box.left-20)s.mode='carry';
    }
    if(s.mode==='carry'){aim({id:s.id,x:e.clientX,y:e.clientY});return}
    const axis=horizontal?e.clientX:e.clientY;
    const distance=(s.axis-axis)/size();
    shift(distance);
    s.speed=.45*s.speed+.55*distance*16/Math.max(8,e.timeStamp-s.time);
    s.axis=axis;s.time=e.timeStamp;
  }
  function finish(e:React.PointerEvent){
    const s=motion.current;
    if(!s||s.pointer!==e.pointerId)return;
    if(s.mode==='pending')move(e);
    const apply=s.mode==='pending'||(s.mode==='carry'&&aim({id:s.id,x:e.clientX,y:e.clientY}));
    release();
    if(apply)wear(s.id);
    if(s.mode==='scroll'&&e.timeStamp-s.time<90){
      let speed=Math.max(-.25,Math.min(.25,s.speed));
      const tick=()=>{
        shift(speed);speed*=.89;
        if(Math.abs(speed)>.006)frame.current=requestAnimationFrame(tick);
      };
      frame.current=requestAnimationFrame(tick);
    }
  }
  return <div className="closet-shelves" ref={rail} role="group" aria-label="Полки"
    onWheel={e=>{cancelAnimationFrame(frame.current);shift((Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)/size())}}
    onPointerDown={e=>{
      const cell=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-item]');
      if(!cell||!e.isPrimary||e.button!==0||motion.current)return;
      cancelAnimationFrame(frame.current);
      e.currentTarget.setPointerCapture(e.pointerId);
      motion.current={pointer:e.pointerId,id:Number(cell.dataset.item),x:e.clientX,y:e.clientY,
        axis:horizontal?e.clientX:e.clientY,time:e.timeStamp,speed:0,mode:'pending'};
    }}
    onPointerMove={move} onPointerUp={finish} onPointerCancel={release}
    onLostPointerCapture={e=>{if(motion.current?.pointer===e.pointerId)release()}}>
    {Array.from({length:Math.ceil(span)+1},(_,line)=>{
      const whole=Math.floor(offset);
      const position=line-(offset-whole);
      const visible=position>-.5&&position<span-.5;
      const style=horizontal?{left:100*position/span+'%',width:100/span+'%'}:{top:100*position/span+'%',height:100/span+'%'};
      return <div key={(whole+line)%count} className="clothes-line" style={style} aria-hidden={!visible}>
        {Array.from({length:stride},(_,slot)=>{
          const id=((whole+line)*stride+slot)%count;
          return <button key={id} type="button" aria-label={labels[kind][id]} aria-pressed={selected===id}
            ref={line===1&&slot===0?suggest:undefined} data-item={id} tabIndex={visible?0:-1}
            onClick={e=>{if(!e.detail)wear(id)}}><Piece kind={kind} id={id}/></button>;
        })}
      </div>
    })}
  </div>;
}
