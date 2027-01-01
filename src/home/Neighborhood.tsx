import React,{useEffect,useRef} from 'react';
import {ArrowRight,Check,Map,Truck,X} from 'lucide-react';
import type {CharacterItem} from '../data/characters';
import {goodById} from '../data/shopGoods';
import {Doll} from '../components/TownWalk';
import {sections,wing} from './world';
import {art,byId,club,loft,localSpots,outside,rooms,useHome} from './collection';
import './neighborhood.css';

export const roomIcons=['sofa','bed','tea','tree','slide','boat'].map(id=>byId.get(id)!.src).concat(club('loft'));
export const walls=[art('lounge'),art('lounge'),art('kitchen'),outside('yard'),outside('park'),outside('sea'),club('day')];
export const rides=['slide','jump','duck','pony','boat','bed','sofa','chair','seat'];
export function Rider({person,ride}:{person:CharacterItem;ride:string}){
  return <span className="garden-rider" data-ride={ride}><Doll person={person}/>{ride==='wheel'&&<i/>}{ride==='bed'&&<img alt="" src={art('moon')}/>}</span>;
}
export function Scenery({id,level}:{id:string;level:number}){
  if(id==='tree')return <>{[0,1,2].slice(0,level).map(i=>
    <img className="garden-apple" alt="" key={i} src={byId.get('apple')!.src}/>)}</>;
  return null;
}

type PlacesProps={open:()=>void;go:(i:number)=>void;carry:boolean;aim:number};
export function Places({open,go,carry,aim}:PlacesProps){
  const home=useHome();
  const outdoors=home.room>=3;
  return <>
    <button className="nest-btn garden-map" aria-label="Все места" onClick={open}>
      <Map/>{!!home.delivery.length?<Truck/>:<img src={outdoors?art('house'):outside('tree')} alt=""/>}
    </button>
    <div className="nest-tabs" data-outdoors={outdoors}>
      {rooms.map((name,i)=>(i>=3)===outdoors&&<button key={i} aria-label={name} aria-pressed={home.room===i}
        onClick={()=>go(i)}><img src={roomIcons[i]} alt=""/></button>)}
    </div>
    {carry&&<div className="garden-transfer" aria-hidden>{roomIcons.map((src,i)=>
      <span data-target={i} key={i} data-hover={aim===i} data-here={i===home.room}><img src={src} alt=""/></span>)}</div>}
  </>;
}

type VisitProps={children:React.ReactNode;close:()=>void;name:string};
export function Window({children,close,name}:VisitProps){
  const ref=useRef<HTMLDialogElement>(null);
  // A truck can open this dialog on pointerup. Its following compatibility click is not a new tap.
  const inside=useRef(false);
  useEffect(()=>{
    const d=ref.current!;d.showModal();return ()=>d.close();
  },[]);
  return <dialog className="garden-window" ref={ref} aria-label={name} onCancel={close}
    onPointerDownCapture={()=>{inside.current=true}}
    onClickCapture={e=>{if(e.detail&&!inside.current){e.preventDefault();e.stopPropagation()}}}
    onClick={e=>{if(e.target===ref.current)close()}}>
    <button className="nest-btn" aria-label="Закрыть" onClick={close}><X/></button>
    {children}
  </dialog>;
}

export function Atlas({close,go}:{close:()=>void;go:(i:number,zone:number)=>void}){
  const {room,zone=0,delivery,rooms:layout,owned}=useHome();
  return <Window close={close} name="Дом и окрестности">
    <div className="world-atlas">{rooms.map((name,i)=>
      <div key={i}>{sections.map(z=>{
        const w=wing(i,z),spots=localSpots(layout[i],z);
        const here=room===i&&zone===z;
        const photo=w?.wall??(i===loft&&layout[i].night?club('night'):walls[i]);
        const truck=delivery.length>0&&(spots.some(s=>s.id==='van')||
          (i===3&&!z&&!layout.some(r=>r.spots.some(s=>s.id==='van'))));
        return <button key={z} aria-label={'Перейти — '+(w?.name??name)} aria-pressed={here}
          onClick={()=>go(i,z)} data-main={!w} style={{backgroundImage:'url('+photo+')'}}>
          {!w&&<img className="world-icon" src={roomIcons[i]} alt=""/>}
          <span>{spots.filter(s=>s.id.startsWith('friend-')).slice(0,3).map(s=>
            <img key={s.id} alt={byId.get(s.id)!.name} src={byId.get(s.id)!.src}/>)}</span>
          {truck?<img className="world-icon" alt="Доставка" src={outside('van')}/>:here?<Check/>:
            w&&owned.includes(w.toy.id)?<img className="world-stamp" alt={w.toy.name} src={w.toy.src}/>:null}
        </button>;
      })}</div>)}</div>
  </Window>;
}

export function Shipment({close,unpack}:{close:()=>void;unpack:()=>void}){
  const {delivery}=useHome();
  return <Window close={close} name="Покупки приехали">
    <div className="garden-unload">
      <img alt="" src={outside('van')}/>
      <div>{Array.from(new Set(delivery)).map(id=>{
        const item=goodById(id);
        const count=delivery.filter(s=>s===id).length;
        return <span key={id}><img alt={item.name} src={item.src}/>{count>1&&<b>{count}</b>}</span>;
      })}</div>
      <button aria-label="Отнести покупки на кухню" onClick={unpack}><ArrowRight/><img alt="" src={art('tea')}/></button>
    </div>
  </Window>;
}
