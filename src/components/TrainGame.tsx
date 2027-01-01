import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, RotateCcw, Shuffle } from 'lucide-react';
import { CHARACTERS, type CharacterItem } from '../data/characters';
import { hasReactionAnim, reactionAnimUrl } from '../data/reactionAssets';
import { art, useGift } from '../home/collection';
import { soundEngine } from '../utils/soundEngine';
import { hasVoice, playVoice } from '../utils/voice';
import { GestureHint, sparkleBurst, useStepHint } from './CookKit';
import { HeroFace, shuffle } from './PlayKit';
import { useCarry, type XY } from './useCarry';
import './TrainGame.css';

const rail = (name:string) => '/assets/rail/'+name+'.webp';
const star = '/assets/items/accessories/star_sticker.webp';
const locations = [
  {id:'station', title:'Вокзал', count:3, intro:'tr_start'},
  {id:'sea', title:'Маяк', count:5, intro:'tr_more'},
  {id:'castle', title:'Замок', count:4, intro:'tr_load'},
];
const toys = [
  ['bear','Мишка'], ['car','Машинка'], ['duckling','Утёнок'], ['dino','Динозаврик'], ['soccer_ball','Мяч'],
].map(([id,name])=>({name,src:'/assets/items/accessories/'+id+'.webp'}));
const tints = [0,38,146,224,288];
const numbers = (n:number) => Array.from({length:n},(_,i)=>i);
type Stop = {
  order:number[];
  linked:number;
  friends:CharacterItem[];
  seats:(CharacterItem|null)[];
  loads:number[][];
};
function newStop(index:number, hero:CharacterItem):Stop {
  const count=locations[index].count;
  const order=shuffle(numbers(count));
  if(order.every((x,i)=>i===x)) order.reverse();
  return {
    order, linked:index===2?count:0,
    friends:[hero,...shuffle(CHARACTERS.filter(f=>f.id!==hero.id)).slice(0,count-1)],
    seats:Array(count).fill(null), loads:numbers(count).map(()=>[]),
  };
}
function whistle(enabled:boolean){
  if(!enabled)return;
  // Two overlapping pipes with a little pitch bend as the valve closes.
  const ctx=soundEngine.ensureContext();
  if(!ctx)return;
  const t=ctx.currentTime;
  for(const pitch of [530,682]){
    const pipe=ctx.createOscillator(),gain=ctx.createGain();
    pipe.type='sine';
    pipe.frequency.setValueAtTime(pitch*.9,t);
    pipe.frequency.linearRampToValueAtTime(pitch,t+.07);
    pipe.frequency.setValueAtTime(pitch,t+.31);
    pipe.frequency.linearRampToValueAtTime(pitch*.84,t+.5);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(.052,t+.05);
    gain.gain.setValueAtTime(.045,t+.29);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.52);
    pipe.connect(gain).connect(ctx.destination);pipe.start(t);pipe.stop(t+.54);
  }
}
function Wagon({index}:{index:number}){
  return <span className="rail-wagon">
    <img alt="" src={rail('wagon')} style={{filter:'hue-rotate('+tints[index]+'deg) brightness('+(index===1?1.52:1)+')'}}/>
    <b>{index+1}</b>
  </span>;
}
type Props = {character:CharacterItem; soundEnabled:boolean};

export function TrainGame({character,soundEnabled,home}:Props & {home:()=>void}){
  const fresh=()=>locations.map((_,i)=>newStop(i,character));
  const [stops,setStops]=useState(fresh);
  const [tickets,stamp]=useState<number[]>([]);
  const [index,select]=useState(0);
  const [running,run]=useState(false);
  const won=tickets.length===locations.length;
  useGift(won);
  function open(i:number){
    if(running||i===index)return;
    soundEngine.playGameFlip(soundEnabled);
    select(i);
  }
  function update(stop:Stop){
    setStops(prev=>prev.map((s,i)=>index===i?stop:s));
  }
  useEffect(()=>{
    if(!running)return;
    playVoice('tr_go',soundEnabled);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const chugs=(reduced?[]:[260,550,810,1040,1240,1420,1580,1730,1870,2000]).map((ms,i)=>
      window.setTimeout(()=>soundEngine.playClack(soundEnabled,i%2),ms));
    const arrive=window.setTimeout(()=>{
      const earned=tickets.includes(index)?tickets:[...tickets,index];
      const next=locations.findIndex((_,i)=>!earned.includes(i));
      soundEngine.playGameReward(soundEnabled);
      stamp(earned);
      update(newStop(index,character));
      if(next!==-1)select(next);
      else playVoice('tr_ok',soundEnabled);
      run(false);
    },reduced?1400:3100);
    return ()=>{clearTimeout(arrive);chugs.forEach(clearTimeout)};
  },[running]);
  return <section className="rail" aria-label="Паровозик" data-place={locations[index].id} data-running={running}>
    <div key={index} className="rail-landscape">
      <img alt="" src={rail(locations[index].id)}/>
    </div>
    {!won?<React.Fragment>
      <nav className="rail-map" aria-label="Остановки">
        {locations.map((place,i)=><button type="button" key={place.id} aria-label={place.title} aria-pressed={i===index}
          disabled={running} data-visited={tickets.includes(i)} onClick={()=>open(i)}>
          <img alt="" src={rail(place.id)}/>
          {tickets.includes(i)&&<img className="rail-stamp" alt="" src={rail('ticket')}/>}
        </button>)}
      </nav>
      <Platform key={index} {...{character,soundEnabled,index,running,update}} stop={stops[index]} depart={()=>run(true)}/>
    </React.Fragment>:<div className="rail-finale">
      <div className="rail-road"/>
      <div className="rail-portrait">
        <img alt={character.name} src={hasReactionAnim(character.id,'partypop')&&!matchMedia('(prefers-reduced-motion: reduce)').matches
          ?reactionAnimUrl(character.id,'partypop'):character.imageSrc}/>
      </div>
      <div className="rail-prizes">{locations.map((p,i)=><img src={rail('ticket')} key={p.id} alt={p.title} style={{animationDelay:i*.13+'s'}}/>)}</div>
      <div className="rail-actions">
        <button aria-label="Домик Анны" onClick={home}><img src={art('house')} alt=""/></button>
        <button aria-label="Ещё раз" onClick={()=>{stamp([]);setStops(fresh());select(0)}}><RotateCcw/></button>
      </div>
    </div>}
  </section>;
}

type PlatformProps=Props & {index:number;stop:Stop;update:(s:Stop)=>void;running:boolean;depart:()=>void};
function Platform({index,character,soundEnabled,stop,update,running,depart}:PlatformProps){
  const {count,intro}=locations[index];
  const {order,linked,friends,seats,loads}=stop;
  const freight=index===2;
  const coupling=linked<count;
  const destination=coupling?linked:freight?loads.findIndex((l,i)=>l.length<i+1):seats.indexOf(null);
  const ready=destination<0;
  const stage=ready?'bell':coupling?'order':freight?'load':'board';
  const [mistake,shake]=useState<number|null>(null);
  const [puff,blow]=useState(0);
  const [happy,smile]=useState(false);
  const [aim,hover]=useState(-1);
  const [surprise,show]=useState(0);
  const track=useRef<HTMLDivElement>(null);
  const slots=useRef<(HTMLDivElement|null)[]>([]);
  const source=useRef<HTMLButtonElement>(null);
  const target=useRef<HTMLDivElement>(null);
  const bell=useRef<HTMLButtonElement>(null);
  const shakeTimer=useRef(0),joyTimer=useRef(0),signalTime=useRef(-1000);
  const freeSeat=(friend:CharacterItem)=>!seats.includes(friend);
  const nextFriend=friends.findIndex(freeSeat);
  const driver=freight?character:friends[0];

  useEffect(()=>{
    if(coupling||stage==='load')playVoice(intro,soundEnabled,undefined,'replace');
    return ()=>{clearTimeout(shakeTimer.current);clearTimeout(joyTimer.current)};
  },[]);
  function cheer(){
    clearTimeout(joyTimer.current);
    smile(true);joyTimer.current=window.setTimeout(()=>smile(false),1050);
  }
  function signal(){
    if(performance.now()-signalTime.current<550)return;
    signalTime.current=performance.now();
    whistle(soundEnabled);blow(n=>n+1);cheer();
  }
  function launch(){
    if(!ready||running)return;
    soundEngine.playOvenDing(soundEnabled);
    signal();depart();
  }
  function oops(i:number){
    shake(i);clearTimeout(shakeTimer.current);
    shakeTimer.current=window.setTimeout(()=>shake(null),440);
    soundEngine.playTapPop(soundEnabled,2);
    if(coupling){
      playVoice('tr_wrong',soundEnabled,undefined,'replace');
      playVoice('d_'+(linked+1),soundEnabled);
    }else if(freight)playVoice('tr_full',soundEnabled);
  }
  function place(item:number,into:number){
    if(ready||running||into<0||into>=count)return;
    if(coupling){
      if(item!==linked||into!==linked)return oops(item);
      update({...stop,linked:linked+1});
      soundEngine.playClack(soundEnabled,linked);
      playVoice('d_'+(linked+1),soundEnabled,undefined,'replace');
    }else if(freight){
      if(loads[into].length>=into+1)return oops(into);
      const n=loads[into].length+1;
      update({...stop,loads:loads.map((items,i)=>i===into?[...items,item]:items)});
      soundEngine.playGamePop(soundEnabled,3+n);
      playVoice('d_'+n,soundEnabled,undefined,'replace');
    }else{
      const friend=friends[item];
      if(!friend||!freeSeat(friend))return;
      if(seats[into])return oops(into);
      update({...stop,seats:seats.map((f,i)=>i===into?friend:f)});
      soundEngine.playGameOk(soundEnabled,into);
      if(hasVoice('hero_'+friend.id))playVoice('hero_'+friend.id,soundEnabled,undefined,'replace');
    }
    cheer();
    const box=slots.current[into]?.getBoundingClientRect();
    if(box)sparkleBurst(box.left+box.width/2,box.top+box.height*.32,9);
  }
  function remove(i:number,j?:number){
    if(running)return;
    soundEngine.playGameFlip(soundEnabled);
    if(freight)update({...stop,loads:loads.map((list,k)=>i===k?list.filter((_,idx)=>idx!==j):list)});
    else update({...stop,seats:seats.map((f,k)=>k===i?null:f)});
  }
  function hit({x,y}:XY){
    const row=track.current?.getBoundingClientRect();
    if(!row||x<row.left-20||x>row.right+20||y<row.top-54||y>row.bottom+36)return -1;
    // The engine also accepts the next wagon. Pick the closest slot when a finger straddles two cars.
    if(coupling)return destination;
    if(ready)return count;
    let nearest=-1, distance=Infinity;
    slots.current.forEach((slot,i)=>{
      const r=slot?.getBoundingClientRect();
      if(!r)return;
      const d=Math.abs(x-r.left-r.width/2);
      if(d<distance&&d<r.width/2+21){nearest=i;distance=d}
    });
    return nearest;
  }
  const {carry,bind}=useCarry((item,point)=>{
    if(running)return;
    if(ready){
      if(!point||hit(point)!==-1)launch();
      return;
    }
    place(item,point?hit(point):destination);
  },p=>hover(hit(p)));
  const hint=useStepHint([stage,linked,seats.filter(Boolean).length,loads.flat().length].join('-'),3200,7800,!running&&!carry);
  function piece(i:number){
    if(ready)return <img alt="" src={rail('bell')}/>;
    if(coupling)return <Wagon index={i}/>;
    if(freight)return <img alt="" src={toys[i].src}/>;
    return <HeroFace hero={friends[i]} emotion="joy" size="100%"/>;
  }
  const choices=coupling?order:numbers(freight?toys.length:friends.length);
  const nextChoice=coupling?linked:freight?0:nextFriend;
  return <div className="rail-platform" data-phase={stage} data-wagons={count}>
    <button className="rail-driver" aria-label={freight||ready?'Гудок':'Другие пассажиры'} disabled={running}
      onClick={()=>{
        if(freight){signal();return}
        const available=shuffle(CHARACTERS.filter(f=>!friends.includes(f)));
        if(ready){signal();return}
        update({...stop,friends:friends.map(f=>freeSeat(f)?available.pop()??f:f)});
        soundEngine.playGameFlip(soundEnabled);
      }}>
      <HeroFace hero={driver} emotion={happy?'joy':'curious'} size="100%"/>
      {!freight&&!ready&&<Shuffle/>}
    </button>
    <button className="rail-landmark" aria-label={['Часы','Зажечь маяк','Салют'][index]} onClick={e=>{
      show(k=>k+1);cheer();sparkleBurst(e.clientX,e.clientY);
      if(index===0)soundEngine.playOvenDing(soundEnabled);
      else soundEngine.playStickerChime(soundEnabled);
    }}/>
    {!!surprise&&<div className="rail-magic" key={surprise}>
      {index===1?<i/>:numbers(9).map(i=><img key={i} alt="" src={index===0?star:'/assets/items/accessories/heart_sticker.webp'}
        style={{left:(i*11+3)+'%',animationDelay:i*.07+'s'}}/>)}
    </div>}
    <div className="rail-road"/>
    <div className="rail-train" ref={track}>
      {numbers(count).reverse().map(i=>{
        const linkedHere=i<linked;
        const full=freight?loads[i].length>i:!!seats[i];
        return <div className="rail-slot" key={i} ref={el=>{slots.current[i]=el;if(i===destination)target.current=el}}
          data-index={i} data-linked={linkedHere} data-full={full} data-next={destination===i}
          data-hover={!!carry&&aim===i} data-shake={!coupling&&mistake===i}>
          {!linkedHere?<span className="rail-space">{i+1}</span>:<>
            <Wagon index={i}/>
            {freight?<React.Fragment>
              <div className="rail-load">{loads[i].map((toy,j)=>
                <button key={j} aria-label={'Снять — '+toys[toy].name} onClick={()=>remove(i,j)}><img alt="" src={toys[toy].src}/></button>
              )}</div>
              <div className="rail-dots">{numbers(i+1).map(j=><i key={j} data-on={j<loads[i].length}/>)}</div>
            </React.Fragment>:seats[i]?
              <button className="rail-passenger" aria-label={'Высадить — '+seats[i]!.name} onClick={()=>remove(i)}>
                <HeroFace hero={seats[i]!} emotion={running?'joy':'curious'} size="100%"/>
              </button>:!coupling&&<i className="rail-seat"/>}
          </>}
          {!running&&!full&&(!coupling||i===destination)&&
            <button type="button" className="rail-place" aria-label={(coupling?'Прицепить вагон ':freight?'Погрузить в вагон ':'Посадить в вагон ')+(i+1)}
              onClick={()=>place(nextChoice,i)}/>}
        </div>;
      })}
      <button className="rail-engine" data-aim={!!carry&&ready&&aim===count} aria-label={ready&&!running?'Отправить поезд':'Дать гудок'} onClick={ready&&!running?launch:signal}>
        <img src={art('train')} alt=""/>
        {puff>0&&<img className="rail-toot" src="/assets/items/accessories/heart_sticker.webp" key={'heart'+puff} alt=""/>}
        <span className="rail-chimney" key={puff}>{numbers(4).map(n=><i key={n}/>)}</span>
      </button>
    </div>
    {running?<div className="rail-tunnel"><img alt="" src={rail('tunnel')}/></div>:
      <div key={stage} className="rail-depot">
        {ready?<button ref={bell} aria-label="Позвонить в колокольчик" className="rail-bell" {...bind(0)}>
          {piece(0)}<ChevronRight/><ChevronRight/>
        </button>:choices.map(i=>{
          const used=coupling?i<linked:!freight&&!freeSeat(friends[i]);
          const label=coupling?'Вагон '+(i+1):freight?toys[i].name:friends[i].name;
          return <button key={i} aria-label={label} disabled={used} ref={i===nextChoice?source:undefined}
            data-help={hint&&i===nextChoice} data-shake={coupling&&mistake===i} data-held={carry?.index===i} {...bind(i)}>
            {used?<Check/>:piece(i)}
          </button>;
        })}
      </div>}
    {carry&&<div className="rail-carry" style={{left:carry.x,top:carry.y}}>{piece(carry.index)}</div>}
    <GestureHint show={hint} kind={ready?'tap':'drag'} target={ready?bell:target} from={source}
      itemSrc={freight&&!ready?toys[0].src:undefined}/>
  </div>;
}
