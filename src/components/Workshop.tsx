import React,{useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {Check,ChevronRight,RotateCcw,Volume2} from 'lucide-react';
import type {CharacterItem} from '../data/characters';
import {art,award} from '../home/collection';
import {soundEngine} from '../utils/soundEngine';
import {isVoicePlaying,playVoice,sayRandom,stopVoice,watchVoice} from '../utils/voice';
import {getActiveHelper} from '../utils/activeHelper';
import {tools,useToolSounds} from './useToolSounds';
import {finishes,paint,plans,saveFinish,toolArt} from './projects';
import {GestureHint,sparkleBurst,useStepHint} from './CookKit';
import {HeroFace} from './PlayKit';
import {useCarry,type XY} from './useCarry';
import './Workshop.css';

type Props={mode:'tools'|'assembly';character:CharacterItem;soundEnabled:boolean;visit:(room:number)=>void;rideTrain:()=>void};
const toys:{id:string;name:string;src:string;ratio:number;bolts:number[][];nails:number[][]}[]=[
  {id:'train',name:'Паровозик',src:art('train'),ratio:1.21,bolts:[[43,84],[79,80]],nails:[[27,19],[68,9]]},
  {id:'boat',name:'Парусник',src:'/assets/items/accessories/sailboat.webp',ratio:.96,bolts:[[23,77],[73,77]],nails:[[44,40],[47,62]]},
  {id:'plane',name:'Самолёт',src:'/assets/items/accessories/airplane_sticker.webp',ratio:1.44,bolts:[[33,73],[67,51],[19,28]],nails:[[43,25],[81,52]]},
  {id:'car',name:'Машинка',src:'/assets/items/accessories/car.webp',ratio:1,bolts:[[51,83],[80,80]],nails:[[22,67],[63,66]]},
];
const verbs=['Просверлить','Закрутить болт','Забить гвоздь'];
const names=['Дрель','Шуруповёрт','Молоток'];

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

function Tools({index,sound,finish}:{index:number;sound:boolean;finish:()=>void}){
  const toy=toys[index];
  const motor=useToolSounds(sound);
  const helper=getActiveHelper();
  const speaking=useSyncExternalStore(watchVoice,isVoicePlaying);
  const helped=useRef(false);
  const [stage,setStage]=useState(0);
  const [worked,mark]=useState<number[]>([]);
  const [active,working]=useState<number|null>(null);
  const [oops,setOops]=useState(-1);
  const busy=useRef(false);
  const timer=useRef<number>(0),wrongTimer=useRef<number>(0);
  const targets=useRef<(HTMLButtonElement|null)[]>([]);
  const toolRef=useRef<HTMLButtonElement>(null),nextRef=useRef<HTMLButtonElement>(null);
  useEffect(()=>()=>{clearTimeout(timer.current);clearTimeout(wrongTimer.current)},[]);
  useEffect(()=>()=>stopVoice(),[]);
  useEffect(()=>{
    if(stage>=3)return;
    const timer=setTimeout(()=>playVoice('fix_'+tools[stage],sound,undefined,stage===0?'replace':'queue'),120);
    return ()=>clearTimeout(timer);
  },[stage,sound]);
  const spots=stage===2?toy.nails:toy.bolts,need=stage===2?3:1;
  const next=spots.findIndex((_,i)=>(worked[i]??0)<need);
  function work(i:number){
    if(busy.current||stage>=3||i<0||worked[i]>=need)return;
    busy.current=true;working(i);motor(stage,worked[i]??0);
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
      soundEngine.playTapPop(sound,1);
      if(stage<3&&!isVoicePlaying())playVoice('fix_'+tools[stage],sound);
      return;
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
  // One extra invitation after a long pause. A fresh action resets the timer.
  useEffect(()=>{
    if(stage>=3||active!==null||carry||helped.current||!sound)return;
    const timer=setTimeout(()=>{
      if(isVoicePlaying())return;
      helped.current=true;playVoice('fix_help',sound);
    },8200);
    return ()=>clearTimeout(timer);
  },[active,stage,carry,sound]);
  const hint=useStepHint(stage+'-'+worked.join(),2900,5700,stage<3&&!carry&&active===null);
  return <>
    {stage<3&&<button className="bench-friend bench-guide" type="button" aria-label="Повторить подсказку"
      data-speaking={speaking} onClick={()=>playVoice('fix_'+tools[stage],sound,undefined,'replace')}>
      <img alt={helper==='zuba'?'Зуба':'Слоня'} src={'/assets/helper_anim/'+helper+'/'+(speaking?'wave':'idle_1')+'.webp'}/>
      <Volume2/>
    </button>}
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

export function Workshop({mode,character,soundEnabled,visit,rideTrain}:Props){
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
    {(furniture||done)&&<div className="bench-friend"><HeroFace hero={character} emotion={done?'joy':'curious'} size="100%"/></div>}
    <Game key={round} index={index} sound={soundEnabled} finish={finish}/>
    {done&&<div className="bench-actions" inert={!ready}>
      <button aria-label="Собрать заново" onClick={()=>pick(index)}><RotateCcw/></button>
      {furniture&&<button aria-label="Поставить в замке" onClick={()=>visit(plans[index].room)}><img alt="" src={art('house')}/></button>}
      {!furniture&&list[index].id==='train'&&<button aria-label="Прокатиться на паровозике" onClick={rideTrain}>
        <img src="/assets/rail/ticket.webp" alt=""/>
      </button>}
      <button aria-label="Следующая игрушка" onClick={()=>pick((index+1)%list.length)}><ChevronRight/></button>
    </div>}
  </section>;
}
