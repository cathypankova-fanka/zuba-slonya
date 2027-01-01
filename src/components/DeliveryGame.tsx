import React,{useEffect,useRef,useState} from 'react';
import {Check,ChevronRight,Package,PackageCheck,Truck} from 'lucide-react';
import {CHARACTERS,type CharacterItem} from '../data/characters';
import {GOODS,GROCERY,type Good} from '../data/shopGoods';
import {art,deliver,outside,visitPlace} from '../home/collection';
import {soundEngine as sound} from '../utils/soundEngine';
import {playVoice} from '../utils/voice';
import {GestureHint,sparkleBurst,useStepHint} from './CookKit';
import {HeroFace,shuffle} from './PlayKit';
import {Finish,Goods,kinds,over,Shelf,Shopper,sparkle,type Travel,units} from './Market';
import {useCarry} from './useCarry';
import './delivery.css';

const anna=CHARACTERS.find(c=>c.id==='baby')!;
const steps=['pack','tape','sticker','drive','arrive'] as const;
type Phase=typeof steps[number];
type Props={character:CharacterItem;soundEnabled:boolean;shipment:Good[];travel:Travel};
function orders(friend:CharacterItem,shipment:Good[]){
  const other=shuffle(CHARACTERS.filter(c=>c!==friend&&c!==anna))[0];
  return (shipment.length?[anna]:[other,anna]).map(to=>{
    const order=to===anna?(shipment.length?shipment:shuffle(GROCERY).slice(0,3)):shuffle(GOODS).slice(0,3);
    const set=kinds(order);
    const extra=shuffle(GOODS.filter(g=>!set.includes(g))).slice(0,6-set.length);
    const people=[to,...shuffle(CHARACTERS.filter(h=>h!==to)).slice(0,2)];
    return {to,order,tray:shuffle([...set,...extra]),houses:shuffle(people),stickers:shuffle(people)};
  });
}
type Order=ReturnType<typeof orders>[number];
export function DeliveryGame({character,soundEnabled:audio,shipment,travel}:Props){
  const [route,reset]=useState(()=>orders(character,shipment));
  const [round,next]=useState(0);
  const stop=route[round];
  return <section className="mart" data-mode="delivery" aria-label="Доставка">
    {stop?<Parcel key={round} {...{stop,audio,round}} advance={()=>next(round+1)}/>:
      <Finish mode="delivery" hero={anna} audio={audio} cart={route[route.length-1].order}
        travel={mode=>{
          if(mode==='house')visitPlace(3);
          travel(mode);
        }}
        again={()=>{reset(orders(character,[]));next(0)}}/>}
  </section>;
}

type ParcelProps={stop:Order;audio:boolean;round:number;advance:()=>void};
function Parcel({stop,audio,round,advance}:ParcelProps){
  const {to,order,tray,stickers}=stop;
  const [phase,step]=useState<Phase>('pack');
  const [cart,fill]=useState<Good[]>([]);
  const [sealed,stamp]=useState(false);
  const [wrong,shake]=useState('');
  const box=useRef<HTMLDivElement>(null),choices=useRef<HTMLDivElement>(null);
  const full=cart.length===order.length;
  const correct=(g:Good)=>units(cart,g.id)<units(order,g.id);
  useEffect(()=>{
    const id={pack:round?'dl_next':'dl_start',tape:'dl_tape',sticker:'dl_sticker',drive:'dl_drive',arrive:'dl_arrive'}[phase];
    const t=window.setTimeout(()=>playVoice(id,audio,undefined,'replace'),200);
    return ()=>clearTimeout(t);
  },[phase]);
  useEffect(()=>{
    if(phase!=='pack'||!full)return;
    sound.playGameOk(audio);
    const timer=window.setTimeout(()=>step('tape'),660);
    return ()=>clearTimeout(timer);
  },[phase,full]);
  useEffect(()=>{
    if(!sealed||phase!=='sticker')return;
    const t=window.setTimeout(()=>step('drive'),970);
    return ()=>clearTimeout(t);
  },[sealed,phase]);
  useEffect(()=>{
    if(!wrong)return;
    const t=window.setTimeout(()=>shake(''),430);return ()=>clearTimeout(t);
  },[wrong]);
  const {carry,bind}=useCarry((i,p)=>{
    if(sealed||phase!=='sticker'||p&&!over(box,p,25))return;
    const c=stickers[i];
    if(c!==to){
      shake(c.id);playVoice('dl_wrong_sticker',audio,undefined,'replace');sound.playGamePop(audio);return;
    }
    stamp(true);sparkle(box);sound.playGameOk(audio);
    playVoice('hero_'+to.id,audio,undefined,'replace');
  });
  const help=useStepHint(phase,3100,7300,!carry&&!sealed&&phase==='sticker');
  const shipped=useRef(false);
  function arrive(){
    if(shipped.current)return;
    shipped.current=true;
    if(to===anna)deliver(order.map(g=>g.id));
    step('arrive');sound.playGameReward(audio);
  }
  if(phase==='drive'||phase==='arrive')return <Road {...{stop,arrive,audio,advance}} here={phase==='arrive'}/>;
  return <div className="mart-layout" data-step={phase}>
    <div className="mart-rounds">{[Package,PackageCheck,Truck].map((Icon,i)=>
      <span key={i} data-active={steps.indexOf(phase)===i}><Icon/></span>)}</div>
    <div className="mart-request">
      <button className="mart-face" data-to={to.id} aria-label={to.name} onClick={()=>playVoice('hero_'+to.id,audio,undefined,'replace')}>
        <Shopper hero={to} happy={full}/>
      </button>
      <div className="mart-ticket">{kinds(order).map(g=>{
        const left=units(order,g.id)-units(cart,g.id);
        return <span data-order={g.id} data-left={left} key={g.id}>
          <img alt={g.name} src={g.src}/>{!left?<Check/>:left>1?<b>{left}</b>:null}
        </span>;
      })}</div>
    </div>
    <div className="mart-center">
      <div className="mart-box" ref={box} aria-label="Коробка" data-closed={phase!=='pack'}>
        {phase==='pack'?<><Package/><Goods cart={cart} take={g=>{fill(cart.filter((_,i)=>i!==cart.indexOf(g)));sound.playTapPop(audio)}}/></>:
          <Tape cross={round>0} audio={audio} done={()=>step('sticker')}/>}
        {phase==='sticker'&&<div className="mart-stamp">{sealed&&<img src={to.imageSrc} alt=""/>}</div>}
      </div>
    </div>
    <div className="mart-base">
      {phase==='pack'?<Shelf items={tray} correct={correct} dim={g=>order.includes(g)&&!correct(g)} disabled={full}
        progress={cart.length} target={box} audio={audio} choose={g=>{
          if(!correct(g)){playVoice('dl_wrong_item',audio,undefined,'replace');return}
          fill([...cart,g]);sound.playGamePop(audio,2+cart.length);
        }}/>:phase==='sticker'?<div className="mart-labels" ref={choices}>{stickers.map((c,i)=>
        <button key={c.id} {...bind(i)} data-sticker={c.id} aria-label={'Наклейка '+c.name}
          disabled={sealed} data-wrong={wrong===c.id} data-dim={sealed&&c===to}>
          <img alt="" src={c.imageSrc}/>
        </button>)}</div>:null}
    </div>
    {carry&&<img className="mart-hand mart-label" alt="" src={stickers[carry.index].imageSrc} style={{left:carry.x,top:carry.y}}/>}
    <GestureHint show={help} kind="scan" noRing target={choices}/>
  </div>;
}

// Fill every segment between touch samples, even if a quick swipe only gives two events.
function Tape({cross,audio,done}:{cross:boolean;audio:boolean;done:()=>void}){
  const [filled,set]=useState<number[]>([]);
  const [strip,next]=useState(0);
  const [complete,seal]=useState(false);
  const ref=useRef<HTMLButtonElement>(null);
  const gesture=useRef<{pointer:number;start:number;last:number}|null>(null);
  const help=useStepHint(strip+'-'+filled.length,2200,6400,!complete);
  const bins=12;
  const axis=(e:React.PointerEvent)=>strip?e.clientX:e.clientY;
  function paint(e:React.PointerEvent){
    const press=gesture.current;
    if(complete||!press||e.pointerId!==press.pointer)return;
    const r=ref.current!.getBoundingClientRect();
    const edge=strip?r.left:r.top;
    const scale=bins/(strip?r.width:r.height);
    const bin=(x:number)=>Math.max(0,Math.min(bins-1,Math.floor((x-edge)*scale)));
    const from=bin(press.last),to=bin(axis(e));
    press.last=axis(e);
    set(prev=>Array.from(new Set([...prev,...Array.from({length:Math.abs(to-from)+1},(_,i)=>Math.min(from,to)+i)])));
  }
  useEffect(()=>{
    if(filled.length<bins-2||complete)return;
    gesture.current=null;
    sound.playGameOk(audio);sparkle(ref);
    if(!strip&&cross){next(1);set([]);return}
    seal(true);done();
  },[filled]);
  return <>
    {Array.from({length:strip+1},(_,k)=>k===strip&&!complete?
      <button className="mart-tape" key={k} data-strip={k} aria-label="Заклеить коробку" ref={ref}
        onPointerDown={e=>{
          if(!e.isPrimary||e.button!==0)return;
          e.currentTarget.setPointerCapture(e.pointerId);
          gesture.current={pointer:e.pointerId,start:axis(e),last:axis(e)};paint(e);sound.playClack(audio);
        }} onPointerMove={paint} onPointerUp={e=>{
          const p=gesture.current;
          if(!p||e.pointerId!==p.pointer)return;
          if(Math.abs(p.start-axis(e))<10)set(Array.from({length:bins},(_,i)=>i));else paint(e);
          gesture.current=null;
        }}
        onLostPointerCapture={()=>{gesture.current=null}}
        onClick={e=>{if(!e.detail)set(Array.from({length:bins},(_,i)=>i))}}>
        {Array.from({length:bins},(_,j)=><i key={j} data-full={filled.includes(j)}/>)}
      </button>:<span className="mart-tape" key={k} data-strip={k}/>)}
    <GestureHint show={help} target={ref} kind={strip?'tap':'stroke'} noRing/>
  </>;
}

const stops=[18,50,82];
function Road({stop,here,arrive,audio,advance}:{stop:Order;here:boolean;arrive:()=>void;audio:boolean;advance:()=>void}){
  const [x,move]=useState(12);
  const [driving,drive]=useState(-1);
  const [wrong,miss]=useState(-1);
  const {houses,to,order}=stop;
  const goal=houses.indexOf(to);
  const van=useRef<HTMLButtonElement>(null),door=useRef<HTMLButtonElement>(null);
  const completed=useRef(false);
  function go(i:number){
    if(i<0||i>2||driving>=0||here)return;
    drive(i);move(stops[i]);miss(-1);sound.playGamePop(audio,3);
  }
  const {carry,bind}=useCarry((_,p)=>{
    if(!p){go(goal);return}
    const pos=100*p.x/innerWidth;
    const i=stops.findIndex(v=>Math.abs(v-pos)<16);
    if(i>=0)go(i);else move(Math.max(12,Math.min(88,pos)));
  });
  useEffect(()=>{
    if(driving<0)return;
    const t=window.setTimeout(()=>{
      drive(-1);
      if(driving===goal){arrive();sparkle(door)}
      else{miss(driving);sound.playGamePop(audio);playVoice('dl_wrong_house',audio,undefined,'replace')}
    },680);
    return ()=>clearTimeout(t);
  },[driving]);
  const finish=()=>{
    if(!here||completed.current)return;
    completed.current=true;
    if(to===anna)playVoice('dl_done',audio);
    advance();
  };
  useEffect(()=>{
    if(!here)return;
    const t=window.setTimeout(finish,4200);
    return ()=>clearTimeout(t);
  },[here]);
  const help=useStepHint(String(wrong),3500,7900,!here&&driving<0&&!carry);
  return <div className="mart-road" data-step={here?'arrive':'drive'}>
    <div className="mart-address">
      <button className="mart-face" aria-label={to.name} onClick={()=>playVoice('hero_'+to.id,audio,undefined,'replace')}>
        <Shopper hero={to} happy={here}/>
      </button>
      <Goods cart={order}/>
    </div>
    {houses.map((c,i)=><button key={c.id} ref={c===to?door:undefined} className="mart-house"
      aria-label={'Домик '+c.name} data-house={c.id} data-wrong={i===wrong} style={{left:stops[i]+'%'}} onClick={()=>go(i)}>
      <img alt="" src={art('house')} style={{filter:'hue-rotate('+(to===anna&&c===to?0:(i+1)*82)+'deg)'}}/>
      <span><HeroFace hero={c} emotion={here&&c===to?'joy':'curious'} size="100%" className="!border-2"/></span>
    </button>)}
    <div className="mart-lane"/>
    <button className="mart-van" aria-label="Фургон" ref={van} {...bind(0)} disabled={driving>=0||here}
      style={{left:(carry?Math.max(12,Math.min(88,100*carry.x/innerWidth)):x)+'%',transition:carry?'none':undefined}}>
      <img src={outside('van')} alt=""/>
      {!here&&<img alt="" src={to.imageSrc}/>}
    </button>
    {here&&<button className="mart-forward" aria-label="Дальше" onClick={finish}><ChevronRight/></button>}
    <GestureHint show={help} kind="drag" target={door} from={van} itemSrc={outside('van')}/>
  </div>;
}
