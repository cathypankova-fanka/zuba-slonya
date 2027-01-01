import React,{useEffect,useRef,useState} from 'react';
import {Check,ChevronRight,RotateCcw} from 'lucide-react';
import type {CharacterItem} from '../data/characters';
import {art,award} from '../home/collection';
import {soundEngine} from '../utils/soundEngine';
import {sayRandom} from '../utils/voice';
import {finishes,paint,plans,saveFinish,toolArt} from './projects';
import {GestureHint,sparkleBurst,useStepHint} from './CookKit';
import {HeroFace} from './PlayKit';
import './Workshop.css';

type XY={x:number;y:number};
type Props={mode:'tools'|'assembly';character:CharacterItem;soundEnabled:boolean;visit:(room:number)=>void};
const toys:{id:string;name:string;src:string;ratio:number;bolts:number[][];nails:number[][]}[]=[
  {id:'train',name:'Паровозик',src:art('train'),ratio:1.21,bolts:[[43,84],[79,80]],nails:[[27,19],[68,9]]},
  {id:'boat',name:'Парусник',src:'/assets/items/accessories/sailboat.webp',ratio:.96,bolts:[[23,77],[73,77]],nails:[[44,40],[47,62]]},
  {id:'plane',name:'Самолёт',src:'/assets/items/accessories/airplane_sticker.webp',ratio:1.44,bolts:[[33,73],[67,51],[19,28]],nails:[[43,25],[81,52]]},
  {id:'car',name:'Машинка',src:'/assets/items/accessories/car.webp',ratio:1,bolts:[[51,83],[80,80]],nails:[[22,67],[63,66]]},
];
const tools=['drill','driver','hammer'];
const verbs=['Просверлить','Закрутить болт','Забить гвоздь'];
const names=['Дрель','Шуруповёрт','Молоток'];

function useCarry(drop:(index:number,at?:XY)=>void) {
  const pointer=useRef<(XY & {id:number;index:number})|null>(null);
  const [carry,move]=useState<(XY & {index:number})|null>(null);
  const clear=()=>{pointer.current=null;move(null)};
  const bind=(index:number)=>({
    onPointerDown(e:React.PointerEvent){
      if(!e.isPrimary||e.button!==0||pointer.current)return;
      e.currentTarget.setPointerCapture(e.pointerId);
      pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY,index};
    },
    onPointerMove(e:React.PointerEvent){
      const p=pointer.current;
      if(p?.id===e.pointerId&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>7)move({x:e.clientX,y:e.clientY,index});
    },
    onPointerCancel:clear,onLostPointerCapture:clear,
    onPointerUp(e:React.PointerEvent){
      const p=pointer.current;
      if(p?.id!==e.pointerId)return;
      clear();
      drop(p.index,Math.hypot(e.clientX-p.x,e.clientY-p.y)>7?{x:e.clientX,y:e.clientY}:undefined);
    },
    onClick(e:React.MouseEvent){if(e.detail===0)drop(index)},
  });
  return {carry,bind};
}

// Reuse the same image and polygon on the shelf, under the finger and in the finished room.
function fragment(path:string){
  const points=path.split(' ').map(pt=>pt.split(',').map(Number));
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  const clipPath='polygon('+points.map(([a,b])=>a+'% '+b+'%').join(',')+')';
  return {x,y,w,h,clipPath};
}
function Assembly({index,sound,finish}:{index:number;sound:boolean;finish:()=>void}){
  const {id,ratio,parts}=plans[index];
  const [placed,set]=useState<number[]>([]);
  const [hue,color]=useState(()=>finishes()[id]??0);
  const board=useRef<HTMLDivElement>(null),first=useRef<HTMLButtonElement>(null),spot=useRef<HTMLSpanElement>(null);
  const next=parts.findIndex((_,i)=>!placed.includes(i));
  const complete=next<0;
  const filter='hue-rotate('+hue+'deg)';
  function piece(i:number){
    const {w,h,x,y,clipPath}=fragment(parts[i][1]);
    return <span style={{aspectRatio:String(w*ratio/h),width:Math.min(100,w*ratio/h*100)+'%'}}>
      <img alt="" src={art(id)} style={{width:10000/w+'%',height:10000/h+'%',left:-100*x/w+'%',top:-100*y/h+'%',clipPath,filter}}/>
    </span>;
  }
  function place(i:number,at?:XY){
    if(placed.includes(i)||!board.current)return;
    const {w,h,x,y}=fragment(parts[i][1]);
    const r=board.current.getBoundingClientRect();
    const cx=r.x+(x+w/2)*r.width/100,cy=r.y+(y+h/2)*r.height/100;
    if(at&&(Math.abs(at.x-cx)>r.width*w/200+46||Math.abs(at.y-cy)>r.height*h/200+46)){
      soundEngine.playTapPop(sound,2);return;
    }
    set(old=>[...old,i]);
    sparkleBurst(cx,cy,12);
    soundEngine.playClack(sound,placed.length);
    if(placed.length+1===parts.length){saveFinish(id,hue);finish()}
  }
  const {carry,bind}=useCarry(place);
  const hint=useStepHint(String(placed.length),3600,6500,!complete&&!carry);
  return <>
    <div className="bench-stage">
      <div className="bench-model" data-complete={complete} ref={board} style={{'--ratio':ratio} as React.CSSProperties}>
        {complete?<img src={art(id)} style={{filter}} alt=""/>:parts.map(([name,path],i)=>{
          const {x,y,w,h,clipPath}=fragment(path);
          const done=placed.includes(i);
          return <React.Fragment key={name}>
            <button type="button" className="bench-part" aria-label={'Поставить — '+name} style={{clipPath}}
              disabled={done} data-focus={carry?.index===i} onClick={()=>place(i)}>
              <img src={art(id)} alt="" style={{filter}}/>
            </button>
            {i===(carry?.index??next)&&<span ref={spot} className="bench-spot" style={{left:x+w/2+'%',top:y+h/2+'%'}}/>}
          </React.Fragment>;
        })}
      </div>
    </div>
    {!complete&&<div className="bench-dock">
      {parts.map(([name],i)=><button type="button" className="bench-chip" aria-label={name} key={i} ref={next===i?first:undefined}
        disabled={placed.includes(i)} data-carry={carry?.index===i} {...bind(i)}>
        {placed.includes(i)?<Check/>:piece(i)}
      </button>)}
    </div>}
    {complete&&<div className="bench-palette">{paint.map((v,i)=>
      <button key={v} aria-label={['Исходный цвет','Золотистый','Мятный','Голубой','Сиреневый'][i]} aria-pressed={v===hue}
        style={{filter:'hue-rotate('+v+'deg)'}} onClick={()=>{color(v);saveFinish(id,v);soundEngine.playGamePop(sound,3+i)}}/>)}</div>}
    {carry&&<div className="bench-chip bench-carry" style={{left:carry.x,top:carry.y}}>{piece(carry.index)}</div>}
    <GestureHint show={hint} kind="drag" from={first} target={spot}/>
  </>;
}

function motor(sound:boolean,tool:number){
  if(!sound)return;
  if(tool===2){soundEngine.playClack(true,1);soundEngine.playNote(true,109,.15,'triangle',.24);return}
  const ctx=soundEngine.ensureContext();
  if(!ctx)return;
  const t=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
  osc.type=tool?'square':'sawtooth';
  filter.frequency.value=tool?570:970;
  osc.frequency.setValueAtTime(64,t);
  osc.frequency.linearRampToValueAtTime(tool?142:244,t+.13);
  osc.frequency.linearRampToValueAtTime(tool?83:174,t+.47);
  osc.frequency.linearRampToValueAtTime(39,t+.57);
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(.047,t+.055);
  gain.gain.linearRampToValueAtTime(.032,t+.48);
  gain.gain.linearRampToValueAtTime(0,t+.59);
  osc.connect(filter).connect(gain).connect(ctx.destination);osc.start(t);osc.stop(t+.6);
}

function Tools({index,sound,finish}:{index:number;sound:boolean;finish:()=>void}){
  const toy=toys[index];
  const [stage,setStage]=useState(0);
  const [worked,mark]=useState<number[]>([]);
  const [active,working]=useState<number|null>(null);
  const [oops,setOops]=useState(-1);
  const busy=useRef(false);
  const timer=useRef<number>(0),wrongTimer=useRef<number>(0);
  const targets=useRef<(HTMLButtonElement|null)[]>([]);
  const toolRef=useRef<HTMLButtonElement>(null),nextRef=useRef<HTMLButtonElement>(null);
  useEffect(()=>()=>{clearTimeout(timer.current);clearTimeout(wrongTimer.current)},[]);
  const spots=stage===2?toy.nails:toy.bolts,need=stage===2?3:1;
  const next=spots.findIndex((_,i)=>(worked[i]??0)<need);
  function work(i:number){
    if(busy.current||stage>=3||i<0||worked[i]>=need)return;
    busy.current=true;working(i);motor(sound,stage);
    timer.current=window.setTimeout(()=>{
      const r=targets.current[i]?.getBoundingClientRect();
      if(r)sparkleBurst(r.left+r.width/2,r.top+r.height/2,stage===2?5:10);
      const scores=spots.map((_,k)=>(worked[k]??0)+Number(k===i));
      busy.current=false;working(null);
      if(scores.every(n=>n>=need)){
        mark([]);setStage(stage+1);
        if(stage===2)finish();else soundEngine.playGameOk(sound,stage+1);
      }else mark(scores);
    },stage===2?300:620);
  }
  const {carry,bind}=useCarry((i,at)=>{
    if(stage!==i){
      clearTimeout(wrongTimer.current);setOops(i);wrongTimer.current=window.setTimeout(()=>setOops(-1),440);
      soundEngine.playTapPop(sound,1);return;
    }
    if(!at){work(next);return}
    let best=-1,d=Infinity;
    spots.forEach((_,k)=>{
      const r=targets.current[k]?.getBoundingClientRect();
      if(!r||worked[k]>=need)return;
      const dist=Math.hypot(at.x-r.x-r.width/2,at.y-r.y-r.height/2);
      if(dist<d&&dist<r.width*.62+34){best=k;d=dist}
    });
    work(best);
  });
  const hint=useStepHint(stage+'-'+worked.join(),2900,5700,stage<3&&!carry&&active===null);
  return <>
    <div className="bench-stage">
      <div className="bench-model toy-job" data-complete={stage===3} data-toy={toy.id}
        style={{'--ratio':toy.ratio} as React.CSSProperties}>
        <img src={toy.src} alt=""/>
        {stage>=2&&toy.bolts.map(([x,y],i)=><i key={i} className="bench-fixed" style={{left:x+'%',top:y+'%'}}/>)}
        {stage===3&&toy.nails.map(([x,y],i)=><i key={i} className="bench-fixed rivet" style={{left:x+'%',top:y+'%'}}/>)}
        {stage<3&&spots.map(([x,y],i)=>{
          const hits=worked[i]??0,done=hits>=need;
          return <button type="button" key={stage+'-'+i} className="bench-target" data-stage={stage} data-active={active===i}
            aria-label={verbs[stage]+' '+(i+1)} disabled={done} data-count={hits}
            ref={el=>{targets.current[i]=el;if(i===next)nextRef.current=el}} style={{left:x+'%',top:y+'%'}}
            onClick={()=>work(i)}>
            <span style={{'--depth':(3-hits)*.32+'em'} as React.CSSProperties}><i/></span>
            {active===i&&<b data-flip={x>59}><img alt="" src={toolArt(tools[stage])}/></b>}
          </button>
        })}
      </div>
    </div>
    {stage<3&&<div className="bench-dock">
      {tools.map((id,i)=><button className="bench-chip" ref={i===stage?toolRef:undefined} type="button"
        key={i} aria-label={names[i]} aria-pressed={stage===i} data-oops={oops===i} {...bind(i)}>
        <img alt="" src={toolArt(id)}/>{i<stage&&<Check/>}
      </button>)}
    </div>}
    {carry&&<img className="bench-carry" src={toolArt(tools[carry.index])} alt="" style={{left:carry.x,top:carry.y}}/>}
    <GestureHint show={hint} kind="drag" from={toolRef} target={nextRef}/>
  </>;
}

export function Workshop({mode,character,soundEnabled,visit}:Props){
  const furniture=mode==='assembly';
  const list=furniture?plans:toys;
  const [index,select]=useState(0),[round,reset]=useState(0),[done,win]=useState(false);
  const [saved,refresh]=useState(finishes);
  const picked=useRef<HTMLButtonElement>(null);
  useEffect(()=>{picked.current?.scrollIntoView({block:'nearest',inline:'center'})},[index]);
  // A touch release can land on the newly mounted 'next' button on mobile.
  const [ready,enable]=useState(false);
  useEffect(()=>{
    if(!done){enable(false);return}
    const timer=window.setTimeout(()=>enable(true),280);
    return ()=>clearTimeout(timer);
  },[done]);
  const pick=(i:number)=>{
    select(i);reset(n=>n+1);win(false);refresh(finishes());soundEngine.playGameFlip(soundEnabled);
  };
  const finish=()=>{
    win(true);refresh(finishes());award(mode);
    soundEngine.playGameReward(soundEnabled);sayRandom('win',6,soundEnabled);
  };
  const Game=furniture?Assembly:Tools;
  return <section className="bench" data-bench={mode} aria-label={furniture?'Собери мебель':'Инструменты'}>
    <nav>{list.map((p,i)=><button key={p.id} aria-label={p.name} aria-pressed={i===index}
      ref={index===i?picked:null} onClick={()=>{if(i!==index)pick(i)}}>
      <img alt="" src={furniture?art(p.id):toys[i].src}/>
      {furniture&&p.id in saved&&<Check/>}
    </button>)}</nav>
    <div className="bench-friend"><HeroFace hero={character} emotion={done?'joy':'curious'} size="100%"/></div>
    <Game key={round} index={index} sound={soundEnabled} finish={finish}/>
    {done&&<div className="bench-actions" inert={!ready}>
      <button aria-label="Собрать заново" onClick={()=>pick(index)}><RotateCcw/></button>
      {furniture&&<button aria-label="Поставить в замке" onClick={()=>visit(plans[index].room)}><img alt="" src={art('house')}/></button>}
      <button aria-label="Следующая игрушка" onClick={()=>pick((index+1)%list.length)}><ChevronRight/></button>
    </div>}
  </section>;
}
