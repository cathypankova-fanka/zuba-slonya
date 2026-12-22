import React,{useEffect,useRef,useState} from 'react';
import {Heart} from 'lucide-react';
import {CharacterItem} from '../data/characters';
import {soundEngine} from '../utils/soundEngine';
import {CookScreen,GestureHint,Plate,sparkleBurst,useStepHint} from './CookKit';
import {Celebrate,P,say,useSteps} from './PlayKit';

const steps=['dig','seed','water','vase','done'] as const;
const voices={dig:'gd_dig',seed:'gd_seed',water:'gd_water',vase:'gd_vase'};
const flowers=['tulip','sunflower','daisy','rose'];
const names=['Тюльпан','Подсолнух','Ромашка','Роза'];
const pots=['#ff739e','#2bc4c6','#b689ff'];
type Carry={i:number;id:number;x:number;y:number;ready:boolean};

export function GardenMission({character,soundEnabled}:{character:CharacterItem;soundEnabled:boolean}){
  const {idx,step,doneFx,next,restart}=useSteps(steps,soundEnabled,voices);
  const [dug,setDug]=useState([0,0,0]);
  const [seeds,setSeeds]=useState([-1,-1,-1]);
  const [growth,setGrowth]=useState([0,0,0]);
  const [watering,setWatering]=useState<number|null>(null);
  const [picked,setPicked]=useState<number[]>([]);
  const [carry,setCarry]=useState<Carry|null>(null);
  const spots=useRef<(HTMLButtonElement|null)[]>([]);
  const bed=useRef<HTMLDivElement>(null),vase=useRef<HTMLDivElement>(null);
  const first=useRef<HTMLButtonElement>(null),packet=useRef<HTMLButtonElement>(null);
  const said=useRef(false);
  const reset=()=>{
    setDug([0,0,0]);setSeeds([-1,-1,-1]);setGrowth([0,0,0]);setPicked([]);setWatering(null);said.current=false;restart();
  };
  const nearest=(x:number,available=(i:number)=>true)=>{
    let best=-1,min=Infinity;
    spots.current.forEach((s,i)=>{
      if(!s||!available(i))return;
      const r=s.getBoundingClientRect(),d=Math.abs(x-r.left-r.width/2);
      if(d<min){best=i;min=d}
    });
    return best;
  };
  function burst(i:number){
    const r=spots.current[i]?.getBoundingClientRect();
    if(r)sparkleBurst(r.left+r.width/2,r.top+r.height*.5,14);
    soundEngine.playGameOk(soundEnabled);
  }
  function plant(kind:number,i:number){
    if(doneFx||i<0||seeds[i]!==-1)return;
    const updated=[...seeds];updated[i]=kind;setSeeds(updated);burst(i);
    if(!updated.includes(-1))next();
  }
  function pick(i:number){
    if(doneFx||picked.includes(i))return;
    setPicked([...picked,i]);burst(i);
    if(picked.length===2)next('gd_ok');
  }
  function tap(i:number){
    if(doneFx)return;
    if(step==='dig'&&dug[i]<2){
      const holes=[...dug];holes[i]++;setDug(holes);
      if(holes[i]===2)burst(i);else soundEngine.playGamePop(soundEnabled,3);
      if(holes.every(n=>n===2))next();
    }else if(step==='seed')plant(i,i);
    else if(step==='vase')pick(i);
  }
  // Holding in one place also waters the next dry pot for younger players.
  useEffect(()=>{
    if(watering===null||step!=='water'||doneFx)return;
    const timer=window.setInterval(()=>setGrowth(old=>{
      const i=old[watering]<10?watering:old.findIndex(v=>v<10);
      return i<0?old:old.map((v,k)=>k===i?v+1:v);
    }),100);
    return ()=>clearInterval(timer);
  },[watering,step,doneFx]);
  const dry=growth.findIndex(n=>n<10);
  const aim=watering!==null&&growth[watering]<10?watering:Math.max(0,dry);
  useEffect(()=>{
    if(step!=='water'||doneFx)return;
    if(!said.current&&growth.some(n=>n>=4)){said.current=true;say('gd_grow',soundEnabled)}
    if(dry<0){setWatering(null);next()}
  },[growth,step,doneFx,dry,next,soundEnabled]);
  function aimVase(x:number,y:number){
    const r=vase.current?.getBoundingClientRect();
    return !!r&&x>=r.left-32&&x<=r.right+32&&y>=r.top-32&&y<=r.bottom+32;
  }
  const hint=useStepHint(step,2700,7000,!doneFx&&!carry&&watering===null&&step!=='done');
  const focus=step==='dig'?dug.findIndex(n=>n<2):step==='seed'?seeds.indexOf(-1):step==='water'?dry:pots.findIndex((_,i)=>!picked.includes(i));
  const bouquet=<div ref={vase} className="flower-vase" data-aim={!!carry} data-ready={carry?.ready} aria-label="Ваза">
    {picked.map((i,k)=><img key={i} alt="" className="bouquet animate-pop-in" src={P(flowers[seeds[i]])} style={{rotate:[-31,31,0][k]+'deg'}}/>)}
    <img alt="" src={P('vase')}/>
  </div>;
  return <CookScreen homeScene stepKey={step} stepIdx={idx} total={steps.length} done={doneFx}
    bg="linear-gradient(#fff2,#fff0),url('/assets/design/bg/garden.webp') center / cover"
    tray={step==='seed'?flowers.map((f,k)=><Plate key={f} src={P(f)} label={names[k]} plateRef={k===0?el=>{packet.current=el}:undefined}
      onPick={()=>plant(k,seeds.indexOf(-1))} target={bed} onDrop={x=>plant(k,nearest(x,i=>seeds[i]===-1))}/>):undefined}>
    {step==='done'?<Celebrate hero={character} soundEnabled={soundEnabled} runKey={0} onRestart={reset}>
      <div style={{height:'21vmin',display:'flex',alignItems:'end',scale:'.55',transformOrigin:'bottom'}}>{bouquet}</div>
    </Celebrate>:<div className="flower-yard">
      <div className="flower-bed" ref={bed}
        onPointerDown={e=>{
          if(step!=='water'||!e.isPrimary||doneFx)return;
          e.currentTarget.setPointerCapture(e.pointerId);setWatering(nearest(e.clientX));
        }}
        onPointerMove={e=>{if(watering!==null&&e.isPrimary)setWatering(nearest(e.clientX))}}
        onLostPointerCapture={e=>{if(e.isPrimary)setWatering(null)}}>
        {pots.map((color,i)=>{
          const g=growth[i],gone=picked.includes(i),seed=seeds[i];
          const image=g>=10?flowers[seed]:g>=6?'bud':g>1?'sprout':'hole';
          return <button key={i} ref={el=>{spots.current[i]=el;if(i===focus)first.current=el}}
            aria-label={'Грядка '+(i+1)} className="plant-pot" style={{'--pot':color} as React.CSSProperties}
            onClick={e=>{if(step!=='vase'||!e.detail)tap(i)}}
            onPointerDown={e=>{
              if(step!=='vase'||gone||doneFx||!e.isPrimary)return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setCarry({id:e.pointerId,x:e.clientX,y:e.clientY,i,ready:false});
            }}
            onPointerMove={e=>{if(carry?.id===e.pointerId)setCarry({...carry,x:e.clientX,y:e.clientY,ready:aimVase(e.clientX,e.clientY)})}}
            onPointerUp={e=>{
              if(carry?.id!==e.pointerId)return;
              const r=e.currentTarget.getBoundingClientRect();
              if(aimVase(e.clientX,e.clientY)||(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom))pick(i);
              setCarry(null);
            }} onPointerCancel={()=>setCarry(null)}>
            <span className="rim"/><Heart className="pot-heart" fill="#ffefb4"/>
            {dug[i]<2?<><span className="dig-mark"/><img className="spade" alt="" src={P('shovel')} style={{rotate:dug[i]?'22deg':'-24deg'}}/></>:
              !gone&&<img key={image} alt="" className="bloom animate-pop-in" src={P(image)} style={{opacity:carry?.i===i?.2:1,scale:image==='hole'?'.71':'1'}}/>}
            {seed>=0&&g<2&&<img className="seed-label" src={P(flowers[seed])} alt=""/>}
            {step==='water'&&g<10&&<span className="fill"><i style={{width:g*10+'%'}}/></span>}
          </button>
        })}
        {step==='water'&&<div className={'garden-can '+(watering!==null?'pour':'')} style={{left:(14+aim*33)+'%'}}>
          <img alt="" src={P('watering_can')}/>{watering!==null&&pots.map((_,k)=><i key={k} style={{left:k*6+'%',animationDelay:-k*.21+'s'}}/>)}
        </div>}
      </div>
      {step==='vase'&&bouquet}
      {carry&&<img className="flower-drag" src={P(flowers[seeds[carry.i]])} alt="" style={{left:carry.x,top:carry.y}}/>}
    </div>}
    <GestureHint show={hint} kind={step==='water'?'hold':step==='dig'?'tap':'drag'} target={step==='vase'?vase:first}
      from={step==='seed'?packet:first} itemSrc={step==='seed'?P('tulip'):step==='vase'&&focus>=0?P(flowers[seeds[focus]]):undefined}/>
  </CookScreen>;
}
