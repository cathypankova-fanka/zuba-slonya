import React,{useEffect,useRef,useState} from 'react';
import {Check,Hand,Play,Star,X} from 'lucide-react';
import type { AllGameMode } from '../data/kitchenData';
import { MAP_MARKERS } from '../data/mapLayout';
import { previewStyle } from '../components/preview';
import { soundEngine as sound } from '../utils/soundEngine';
import { sparkleBurst } from '../components/CookKit';
import { art, byId, giftCount, objects, nextPrize, useHome, unwrap } from './collection';
import './parcels.css';

export function HomeLink({town,open}:{town:boolean;open:()=>void}){
  const {gifts}=useHome();
  if(!town&&!gifts.length)return null;
  return <button className="nest-link" data-town={town} aria-label="Домик Анны" onClick={open}>
    <img src={art('house')} draggable={false} alt=""/>
    {!!gifts.length&&<img src={art('gift')} draggable={false} alt="Подарок"/>}
  </button>
}

export function GiftFlash(){
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    let timer:number;
    function earn(){
      setVisible(true);
      clearTimeout(timer);
      timer=window.setTimeout(()=>setVisible(false),2500);
    }
    window.addEventListener('anna-gift',earn);
    return ()=>{clearTimeout(timer);window.removeEventListener('anna-gift',earn)};
  },[]);
  return visible?<div className="nest-earned" role="status" aria-label="Подарок для домика">
    <img src={art('house')} alt=""/><img src={art('gift')} alt=""/>
  </div>:null;
}

type Props={place:(id:string)=>void;close:()=>void;play:(mode:AllGameMode)=>void;audio:boolean};
const challenges:AllGameMode[]=['pizza','lift','fruitart','cake','memory','fishing','domino','face','popit','emotions'];

export function Parcels({place,close,play,audio}:Props){
  const {gifts,owned}=useHome();
  const [prize,setPrize]=useState('');
  const [pull,setPull]=useState(0);
  const dialog=useRef<HTMLDialogElement>(null);
  const start=useRef<{x:number;y:number;id:number}|null>(null);
  useEffect(()=>{
    const d=dialog.current!;
    d.showModal();
    return ()=>d.close();
  },[]);
  function open(){
    const id=unwrap();
    if(!id)return;
    setPrize(id);
    sparkleBurst(innerWidth/2,innerHeight/2,40);
    sound.playCelebrationFanfare(audio);
  }
  const item=byId.get(prize);
  const unlocked=giftCount-(objects.filter(id=>!owned.includes(id)).length);
  const choices=challenges.map((_,i)=>challenges[(unlocked+i)%challenges.length])
    .map(mode=>({mode,id:nextPrize(mode)})).filter(({id},i,a)=>id && a.findIndex(o=>o.id===id)===i).slice(0,3);
  return <dialog ref={dialog} className="nest-parcel" aria-label="Подарки для домика" onCancel={close}>
    <button className="nest-btn parcel-close" aria-label="Закрыть подарки" onClick={close}><X/></button>
    <div className="parcel-show">
      {item ? <>
        <div className="parcel-prize" aria-label={item.name}>
          <img alt={item.name} src={item.src} draggable={false}/>
        </div>
        <button className="nest-btn parcel-check" aria-label="Поставить в комнате" onClick={()=>place(item.id)}><Check/></button>
      </> : gifts.length ? <button className="parcel-box" aria-label="Открыть подарок"
        onPointerDown={e=>{
          if(!e.isPrimary||e.button!==0)return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current={x:e.clientX,y:e.clientY,id:e.pointerId};
        }}
        onPointerMove={e=>{
          const g=start.current;
          if(g&&g.id===e.pointerId)setPull(Math.min(1,Math.hypot(e.clientX-g.x,e.clientY-g.y)/100));
        }}
        onPointerUp={e=>{
          if(start.current?.id!==e.pointerId)return;
          start.current=null;
          open();
        }}
        onLostPointerCapture={()=>{start.current=null;setPull(0)}}
        onClick={e=>{if(!e.detail)open()}}>
        <img src={art('gift')} alt="" draggable={false} style={{scale:1+pull*.18,rotate:pull*13+'deg'}}/>
        <Hand fill="#ffd7a3"/>
      </button> : choices.length ? <div className="parcel-games">
        {choices.map(({mode,id})=>{
          const game=MAP_MARKERS.find(m=>m.mode===mode)!;
          const reward=byId.get(id!)!;
          return <button key={mode} aria-label={game.aria+' — '+reward.name} onClick={()=>play(mode)}>
            <img src={reward.src} alt=""/>
            <span style={previewStyle(mode)}><Play fill="white"/></span>
          </button>
        })}
      </div> : <button className="parcel-prize" aria-label="Все подарки собраны" onClick={close}>
        <img src="/assets/items/accessories/trophy.webp" alt=""/>
      </button>}
      <div className="parcel-count"><Star fill="#ffca26"/>{unlocked} / {giftCount}</div>
    </div>
  </dialog>
}
