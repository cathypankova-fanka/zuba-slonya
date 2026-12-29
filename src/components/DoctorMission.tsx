import { useGift } from '../home/collection';
import './DoctorMission.css';
import {stopVoice} from '../utils/voice';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CharacterItem, CHARACTERS } from '../data/characters';
import { soundEngine } from '../utils/soundEngine';
import { CookScreen, GestureHint, NeedRow, Plate, sparkleBurst, useStepHint } from './CookKit';
import { HeroFace, P, say, shuffle } from './PlayKit';

// Three friends per visit. Cycle the five scenarios before repeating one.
type ToolId = 'listen' | 'temp' | 'med' | 'plaster' | 'ice' | 'bandage' | 'vitamin';
const TOOLS: Record<ToolId, { src: string; name: string; voice: string }> = {
  listen: { src: P('stethoscope'), name: 'Стетоскоп', voice: 'dc_listen' },
  temp: { src: P('thermometer'), name: 'Градусник', voice: 'dc_temp' },
  med: { src: P('medicine'), name: 'Лекарство', voice: 'dc_med' },
  plaster: { src: P('plaster'), name: 'Пластырь', voice: 'dc_plaster' },
  ice: { src: P('ice_pack'), name: 'Лёд', voice: 'dc_ice' },
  bandage: { src: P('bandage'), name: 'Бинт', voice: 'dc_bandage' },
  vitamin: { src: P('vitamin'), name: 'Витаминка', voice: 'dc_vitamin' },
};

type AilmentId = 'bump' | 'fever' | 'tummy' | 'scratch' | 'throat';
interface Ailment { id: AilmentId; voice: string; tools: ToolId[] }
const AILMENTS: Ailment[] = [
  { id: 'bump', voice: 'dc_bump', tools: ['ice', 'plaster'] },
  { id: 'fever', voice: 'dc_fever', tools: ['temp', 'med', 'vitamin'] },
  { id: 'tummy', voice: 'dc_tummy', tools: ['listen', 'med'] },
  { id: 'scratch', voice: 'dc_scratch', tools: ['plaster', 'bandage'] },
  { id: 'throat', voice: 'dc_throat', tools: ['listen', 'temp', 'vitamin'] },
];

const gifts=[
  ['butterfly_blue','Бабочка'],['rocket','Ракета'],['unicorn_face','Единорог'],
  ['rainbow','Радуга'],['ladybug','Божья коровка'],['dragon_cute','Дракончик'],
];
const sticker=(id:string)=>`/assets/items/accessories/${id}.webp`;
const room="var(--clinic-background) center / 100% 100%";
type Visit={patient:CharacterItem; ailment:Ailment; gift?:string};
type Props={character:CharacterItem;soundEnabled:boolean};

function waitingRoom(character:CharacterItem,round:number):Visit[]{
  const friends=shuffle(CHARACTERS.filter(c=>c.id!==character.id));
  const people=round===0?[character,...friends]:friends;
  return people.slice(0,3).map((patient,i)=>({patient,ailment:AILMENTS[(round*3+i)%AILMENTS.length]}));
}

export function DoctorMission({character,soundEnabled}:Props){
  const [round,setRound]=useState(0);
  const [visits,setVisits]=useState(()=>waitingRoom(character,0));
  const [active,setActive]=useState<number|null>(null);
  const done=visits.every(v=>v.gift);
  useGift(done);
  if(active!==null)return <Treatment {...visits[active]} round={round} sound={soundEnabled} finish={gift=>{
    setVisits(old=>old.map((v,i)=>i===active?{...v,gift}:v));
    setActive(null);
  }}/>;
  return <CookScreen stepKey="clinic-waiting" stepIdx={0} total={0} bg={room}>
    <section className="clinic-queue" aria-label="Приёмная">
      <img className="clinic-bag" src={P('doctor_bag')} alt=""/>
      <div className="clinic-guests">
        {visits.map(({patient,ailment,gift},i)=><button key={patient.id} type="button" disabled={!!gift}
          aria-label={patient.name} onClick={()=>{soundEngine.playGamePop(soundEnabled,5);setActive(i)}}>
          <HeroFace hero={patient} size="var(--guest)" emotion={gift?'joy':'sad'}/>
          <span><img src={gift?sticker(gift):TOOLS[ailment.tools[0]].src} alt=""/></span>
        </button>)}
      </div>
      {done&&<button className="clinic-replay" aria-label="Ещё раз" onClick={()=>{
        soundEngine.playStickerChime(soundEnabled);
        setVisits(waitingRoom(character,round+1));setRound(round+1);
      }}><img src="/assets/design/ui/btn_replay.webp" alt=""/></button>}
    </section>
  </CookScreen>;
}

function Treatment({patient,ailment,sound,finish,round}:Visit & {sound:boolean;finish:(gift:string)=>void;round:number}){
  const [idx,setIdx]=useState(0);
  const tool:ToolId|undefined=ailment.tools[idx];
  const [progress,setProgress]=useState(0);
  const [wrong,setWrong]=useState<ToolId>();
  const [gift,setGift]=useState('');
  const [placed,setPlaced]=useState([.75,.78]);
  const hero=useRef<HTMLDivElement>(null);
  const hintFrom=useRef<HTMLButtonElement>(null);
  const pending=useRef(false);
  const stroke=useRef(0);
  const pointer=useRef<{x:number;y:number;id:number}|null>(null);
  function distance(amount:number){
    if(!tool||!handsOn||pending.current)return;
    stroke.current+=amount;
    if(stroke.current>=.32){stroke.current=0;treat(tool)}
  }
  const lastWrong=useRef(0);
  const timers=useRef<number[]>([]);
  function later(fn:()=>void,delay:number){
    timers.current.push(window.setTimeout(fn,delay));
  }
  useEffect(()=>()=>{timers.current.forEach(clearTimeout);stopVoice()},[]);
  useEffect(()=>{
    if(!tool){say('dc_ok',sound);return}
    if(idx===0)say(ailment.voice,sound);
    say(TOOLS[tool].voice,sound);
  },[idx]);
  const shelf=useMemo(()=>{
    const others=shuffle((Object.keys(TOOLS) as ToolId[]).filter(t=>!ailment.tools.includes(t)));
    return shuffle([...ailment.tools,...others].slice(0,4));
  },[ailment]);
  const present=useMemo(()=>shuffle(gifts).slice(0,4),[round]);
  const hint=useStepHint(patient.id+idx+'-'+progress,3400,7500,!gift&&progress<3);
  const handsOn=tool==='listen'||tool==='ice'||tool==='bandage';
  const success=progress===3;
  const has=(id:ToolId)=>ailment.tools.slice(0,idx+(success?1:0)).includes(id);
  const bump=ailment.id==='bump';
  const scratch=ailment.id==='scratch';
  const fever=ailment.id==='fever'||ailment.id==='throat';
  const happy=!tool||(success&&idx===ailment.tools.length-1);

  function treat(t:ToolId){
    if(pending.current||!tool)return;
    if(t!==tool){
      setWrong(t);
      soundEngine.playGamePop(sound,0);
      later(()=>setWrong(undefined),550);
      if(Date.now()-lastWrong.current>6000){lastWrong.current=Date.now();say('dc_wrong',sound)}
      return;
    }
    setWrong(undefined);
    if(!progress)stopVoice();
    const next=handsOn?progress+1:3;
    setProgress(next);
    if(t==='listen'){
      soundEngine.playNote(sound,136,.13,'sine',.34);
      later(()=>soundEngine.playNote(sound,104,.16,'sine',.34),160);
    }else if(t==='med'||t==='vitamin')soundEngine.playGameChomp(sound);
    else soundEngine.playGamePop(sound,next+2);
    if(next<3)return;
    pending.current=true;
    later(()=>{
      const r=hero.current?.getBoundingClientRect();
      if(r)sparkleBurst(r.left+r.width*.5,r.top+r.height*.44,14);
      soundEngine.playGameOk(sound,idx);
    },470);
    later(()=>{stroke.current=0;setProgress(0);setIdx(i=>i+1);pending.current=false},tool==='temp'?1550:1050);
  }
  function give(id:string,x?:number,y?:number){
    if(pending.current)return;
    pending.current=true;
    const r=hero.current?.getBoundingClientRect();
    if(r&&x!==undefined&&y!==undefined){
      const clamp=(n:number)=>Math.max(.14,Math.min(.86,n));
      setPlaced([clamp((x-r.left)/r.width),clamp((y-r.top)/r.height)]);
    }
    setGift(id);
    soundEngine.playStickerChime(sound);
    later(()=>finish(id),1400);
  }

  return <CookScreen stepKey={'clinic-'+idx} stepIdx={idx} total={ailment.tools.length+1} bg={room} trayLoop
    tray={<div className="clinic-case">
      {tool?shelf.map(t=><Plate key={t} src={TOOLS[t].src} label={TOOLS[t].name} target={hero}
        size="min(19vw,17vh,122px)" dim={has(t)&&t!==tool} wrong={wrong===t} plateRef={t===tool?hintFrom:undefined}
        selected={t===tool&&progress>0} brush={t===tool&&handsOn?distance:undefined}
        onPick={()=>treat(t)} onDrop={()=>{stroke.current=0;treat(t)}}/>):
        present.map(([id,name],i)=><Plate key={id} src={sticker(id)} label={name} size="min(19vw,17vh,122px)" plateRef={i===0?hintFrom:undefined}
          target={hero} onPick={()=>give(id)} onDrop={(x,y)=>give(id,x,y)} selected={gift===id}/>)}
    </div>}>
    <div className="clinic-exam" data-tool={tool??'gift'}>
      {tool?<NeedRow ordered items={ailment.tools.map((id,i)=>({key:id,src:TOOLS[id].src,done:i<idx||i===idx&&success,now:i===idx}))}/>:
        <img className="clinic-present" src={sticker('gift')} alt="Подарок"/>}
      <div ref={hero} className="clinic-patient" role="button" tabIndex={0} aria-label={patient.name}
        onPointerDown={e=>{
          if(!e.isPrimary||!handsOn||!progress)return;
          e.currentTarget.setPointerCapture(e.pointerId);
          pointer.current={x:e.clientX,y:e.clientY,id:e.pointerId};
        }}
        onPointerMove={e=>{
          const prev=pointer.current;
          if(!prev||prev.id!==e.pointerId)return;
          distance(Math.hypot(e.clientX-prev.x,e.clientY-prev.y)/e.currentTarget.clientWidth);
          pointer.current={x:e.clientX,y:e.clientY,id:e.pointerId};
        }}
        onLostPointerCapture={()=>{pointer.current=null;stroke.current=0}}
        onClick={()=>{if(tool&&handsOn&&progress)treat(tool)}}
        onKeyDown={e=>{if(tool&&handsOn&&progress&&(e.key==='Enter'||e.key===' '))treat(tool)}}>
        <HeroFace hero={patient} emotion={gift?'laugh':happy?'joy':progress||idx?'curious':'sad'} size="var(--patient)">
          {fever&&!has('med')&&!has('vitamin')&&<><i className="clinic-blush"/><i className="clinic-blush right"/></>}
          {bump&&!has('plaster')&&<span className="clinic-bump" style={{scale:has('ice') ? .45 : 1-progress*.17}}/>}
          {scratch&&!has('plaster')&&<span className="clinic-scratch"/>}
          {has('plaster')&&<img src={P('plaster')} alt="" className={'clinic-patch '+(bump?'forehead':'')}/>}
          {ailment.id==='throat'&&!happy&&<img src={sticker('scarf')} alt="" className="clinic-scarf"/>}
          {tool==='bandage'&&<span className="clinic-wrap" style={{width:progress*34+'%'}}/>}
        </HeroFace>
        {tool&&progress>0&&<img key={idx} className={'clinic-action '+tool} src={tool==='med'?P('spoon'):TOOLS[tool].src} alt=""/>}
        {tool==='temp'&&success&&<div className="clinic-temp"><i/></div>}
        {handsOn&&<div className="clinic-meter" role="progressbar" aria-label="Помощь" aria-valuenow={progress} aria-valuemax={3}>
          {[1,2,3].map(n=><img key={n} data-lit={n<=progress} src={P('heart')} alt=""/>)}
        </div>}
        {gift&&<img className="clinic-sticker" src={sticker(gift)} alt="" style={{left:placed[0]*100+'%',top:placed[1]*100+'%'}}/>}
      </div>
    </div>
    <GestureHint show={hint} kind={progress?'tap':'drag'} from={hintFrom} target={hero}/>
  </CookScreen>;
}
