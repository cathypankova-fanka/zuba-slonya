import React,{useEffect,useState} from 'react';
import {CornerDownLeft,Star,X} from 'lucide-react';
import {byId,useHome} from './collection';
import {type Cabinet,locker} from './lifeData';
import './lockers.css';

const anchors=[[84,95],[15,94],[13,62],[86,94],[47,59],[13,92],[84,69]];
export function binAnchor(room:number,side:boolean){return side?[85,61]:anchors[room]}
export function Treasure({bin,room,side,open,expanded,drop}:{
  bin:Cabinet;room:number;side:boolean;open:()=>void;expanded:boolean;drop:boolean;
}){
  const [x,y]=binAnchor(room,side);
  return <button className="little-box" aria-label="Открыть шкафчик" aria-expanded={expanded}
    data-box={bin.key} data-sidebox={side} data-drop={drop} style={{left:x+'%',top:y+'%'}} onClick={open}>
    <img alt="" src={locker(bin.style)}/><Star fill="white"/>
  </button>;
}

type Binding={
  onPointerDown:(e:React.PointerEvent<HTMLButtonElement>)=>void;
  onClick:(e:React.MouseEvent)=>void;
};
type Props={bin:Cabinet;deposit:string;store:()=>void;close:()=>void;moving:boolean;bind:(id:string)=>Binding};
const colors:Record<string,string>={
  cold:'#7de0ce',moon:'#8781f0',shell:'#67d9e8',crown:'#cc9bf8',paints:'#acf08e',sunflower:'#ffd95c',
  travel:'#79cdff',tools:'#70a9ff',circus:'#ff795c',pirate:'#df9755',hut:'#d9a770',bow:'#e594ff',
};

export function Cupboard({bin,close,moving,bind,deposit,store}:Props){
  const home=useHome();
  const [closing,shut]=useState(false);
  const spots=home.rooms.flatMap(r=>r.spots);
  const used=new Set(spots.flatMap(s=>s.holds?[s.id,s.holds]:[s.id]));
  const extras=spots.filter(s=>s.inside===bin.key);
  const slots=[...bin.contents.map(t=>used.has(t.id)?'':t.id),extras[0]?.id,extras[1]?.id];
  const drawers=bin.key==='drawers';
  const carried=byId.get(deposit);
  const own=bin.contents.findIndex(t=>t.id===deposit);
  const slot=own>=0?own:4+extras.length;
  useEffect(()=>{
    if(!closing)return;
    const t=setTimeout(close,300);
    return ()=>clearTimeout(t);
  },[closing,close]);
  return <div className="little-open" data-swing={closing?'shut':'open'} data-drawers={drawers} data-moving={moving}
    role="group" aria-label={'Внутри — '+bin.label} style={{'--wood':colors[bin.style]??'#ff9dac'} as React.CSSProperties}>
    <div className="little-shelves" data-box={bin.key}>
      {[0,1,2].map(n=><div key={n} className="little-drawer">
        {slots.slice(2*n,2*n+2).map((id,i)=>{
          const item=id&&byId.get(id);
          const original=bin.contents[n*2+i];
          if(carried&&slot===n*2+i&&!item)return <button key={i} className="little-put"
            onClick={store} aria-label={'Положить в шкафчик — '+carried.name}>
            <img src={carried.src} alt=""/><CornerDownLeft/>
          </button>;
          return item?<button key={i} data-inside={id} aria-label={'Достать — '+item.name} {...bind(id)}>
            <img src={item.src} draggable={false} alt=""/>
          </button>:<span key={i}>{original?<img src={original.src} alt=""/>:<CornerDownLeft/>}</span>;
        })}
        {drawers&&<i/>}
      </div>)}
      {!drawers&&[0,1].map(n=><i key={n} className="little-door" style={{backgroundImage:'url('+locker(bin.style)+')'}}/>)}
    </div>
    <button className="nest-btn little-shut" aria-label="Закрыть шкафчик" onClick={()=>shut(true)}><X/></button>
  </div>;
}
