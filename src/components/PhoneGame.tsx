import React,{useEffect,useRef,useState} from 'react';
import {ChevronRight,Delete,Grip,Heart,Phone,PhoneOff,PhoneIncoming,Users} from 'lucide-react';
import {CHARACTERS,type CharacterItem} from '../data/characters';
import type {AllGameMode} from '../data/kitchenData';
import {emotionUrl,hasEmotion} from '../data/emotionAssets';
import {hasReactionAnim,reactionAnimUrl} from '../data/reactionAssets';
import {art,bringFriends,club} from '../home/collection';
import {soundEngine as sound} from '../utils/soundEngine';
import {playVoice} from '../utils/voice';
import {wishes,hasSticker} from '../utils/wishes';
import {GestureHint,useStepHint} from './CookKit';
import {GameIcon} from './TownHub';
import {randomHero} from './PlayKit';
import {useCarry} from './useCarry';
import './phone.css';

const number=(index:number)=>String(index+1).padStart(2,'0');
const greetings=[
  ['kiss','Послать сердечко',club('invite')],
  ['peekaboo','Ку-ку',art('bear')],
  ['dance','Потанцевать',club('records')],
  ['partypop','Салют',club('gold')],
];
type Props={character:CharacterItem;soundEnabled:boolean;invite:(friend:CharacterItem,mode:AllGameMode)=>void; home:()=>void};
type Line='idle'|'ring'|'dial'|'talk';
export function PhoneGame({character,soundEnabled:audio,invite,home}:Props){
  const [line,setLine]=useState<Line>('idle');
  const [caller,select]=useState(character);
  const [digits,type]=useState('');
  const [book,open]=useState(true);
  const [waiting,wait]=useState(true);
  const [greeting,send]=useState<{i:number}|null>(null);
  const first=useRef(true);
  const display=useRef<HTMLDivElement>(null);
  const green=useRef<HTMLButtonElement>(null);
  const row=useRef<HTMLDivElement>(null);
  const hint=useStepHint(line,2200,5000,line==='ring');
  const match=digits.length===2?CHARACTERS[Number(digits)-1]:undefined;
  const person=line==='idle'?match:caller;
  const talking=line==='talk';
  const ring=line==='ring';

  useEffect(()=>{
    if(line==='idle'&&waiting){
      const t=setTimeout(()=>{
        select(first.current?character:randomHero(CHARACTERS,character.id));
        first.current=false;setLine('ring');
      },first.current?2900:7500);
      return ()=>clearTimeout(t);
    }
    if(line==='ring'){
      let k=0;
      const r=setInterval(()=>{
        const n=k++%7;
        if(n<2&&k<45)sound.playGamePop(audio,8+n*2);
      },170);
      const t=setTimeout(()=>playVoice('ph_ring',audio),740);
      return ()=>{clearInterval(r);clearTimeout(t)};
    }
    if(line==='dial'){
      sound.playGamePop(audio,3);
      const t=setTimeout(()=>setLine('talk'),720);
      return ()=>clearTimeout(t);
    }
    if(line==='talk'){
      sound.playGameOk(audio);
      playVoice('call_'+caller.id,audio,undefined,'replace');
    }
  },[line,caller,character,waiting,audio]);
  useEffect(()=>{
    if(!greeting)return;
    const t=setTimeout(()=>send(null),2850);
    return ()=>clearTimeout(t);
  },[greeting]);
  const dial=(friend:CharacterItem)=>{
    select(friend);setLine('dial');type('');
  };
  const hangUp=()=>{
    sound.playGamePop(audio,1);setLine('idle');type('');wait(true);send(null);
  };
  const browse=(show:boolean)=>{
    if(ring)setLine('idle');
    wait(false);open(show);type('');
  };
  const {carry,bind}=useCarry((i,p)=>{
    if(p){
      const r=display.current?.getBoundingClientRect();
      if(!r||p.x<r.left-24||p.y<r.top-24||p.x>r.right+24||p.y>r.bottom+24)return;
    }
    if(talking){
      send({i});sound.playTapPop(audio,4+i);
    }else if(book&&line!=='dial')dial(CHARACTERS[i]);
  });
  const anim=greeting?greetings[greeting.i][0]:'';
  const wish=wishes(caller.id).find(id=>!hasSticker(caller.id,id))??wishes(caller.id)[0];
  return <section className="toy-call" data-line={line} style={{backgroundImage:'url('+art('lounge')+')'}}>
    <div className="call-case">
      <div className="call-window" ref={display} style={{backgroundImage:'url('+club('day')+')'}}>
        {person?<div className="call-face" style={{backgroundColor:person.accentBg}}>
          <img alt={ring?'Кто звонит?':person.name} key={anim} src={
            anim&&hasReactionAnim(person.id,anim)?reactionAnimUrl(person.id,anim):
            hasEmotion(person.id,'joy')?emotionUrl(person.id,'joy'):person.imageSrc}/>
          {ring&&<strong>?</strong>}
          {greeting&&<img className="call-heart" alt="" src={greetings[greeting.i][2]}/>}
        </div>:<img className="call-toy" alt="" src={club('phone')}/>}
        {ring?<PhoneIncoming/>:<b>{person?person.name:digits||<Heart fill="currentColor"/>}
          {person&&<em>{number(CHARACTERS.indexOf(person))}</em>}</b>}
      </div>
      <div className="call-panel">
        <nav>
          {!talking&&<>
            <button disabled={line==='dial'} aria-label="Друзья" aria-pressed={book} onClick={()=>browse(true)}><Users/></button>
            <button disabled={line==='dial'} aria-label="Набрать номер" aria-pressed={!book} onClick={()=>browse(false)}><Grip/></button>
            <button ref={green} className="call-green" aria-label="Зелёная трубка" disabled={line==='dial'}
              onClick={()=>{
                if(ring){setLine('talk');return}
                if(digits&&!match){browse(true);sound.playGameFlip(audio);return}
                dial(match??randomHero(CHARACTERS,character.id));
              }}><Phone fill="white"/></button>
          </>}
          {talking&&greetings.map((g,i)=><button key={i} aria-label={g[1]} {...bind(i)}><img alt="" src={g[2]}/></button>)}
          <button aria-label="Красная трубка" className="call-red" onClick={hangUp}><PhoneOff fill="white"/></button>
        </nav>
        {talking?<div className="call-options">
          <button aria-label={'Пригласить в дом — '+caller.name} onClick={()=>{bringFriends([caller.id]);home()}}>
            <img src={art('house')} alt=""/><img src={club('invite')} alt=""/></button>
          <button aria-label={'День рождения — '+caller.name} onClick={()=>invite(caller,'birthday')}>
            <img src={art('cake')} alt=""/><img src={club('gold')} alt=""/></button>
          <button aria-label={'Играть вместе — '+caller.name} onClick={()=>invite(caller,wish)}><GameIcon mode={wish}/></button>
        </div>:book?<div className="call-list">
          <div ref={row} onPointerDown={()=>wait(false)}>
            {CHARACTERS.map((c,i)=><button disabled={line==='dial'} key={c.id} {...bind(i)} aria-label={'Позвонить — '+c.name}
              style={{backgroundColor:c.accentBg}}>
              <img src={c.imageSrc} alt=""/><em>{number(i)}</em></button>)}
          </div>
          <button aria-label="Ещё друзья" onClick={()=>{
            wait(false);
            const el=row.current!;
            el.scrollBy({left:el.scrollLeft+el.clientWidth>=el.scrollWidth-3?-el.scrollWidth:el.clientWidth*.85,top:el.scrollTop+el.clientHeight>=el.scrollHeight-3?-el.scrollHeight:el.clientHeight*.85,behavior:'smooth'});
          }}><ChevronRight/></button>
        </div>:<div className="call-pad">
          {['1','2','3','4','5','6','7','8','9','0'].map(n=><button key={n} disabled={line==='dial'} aria-label={'цифра '+n}
            onClick={()=>{wait(false);type((digits.length===2?'':digits)+n);if(ring)setLine('idle');
              sound.playGamePop(audio,3+Number(n)%7);playVoice('d_'+n,audio,undefined,'replace')}}>{n}</button>)}
          <button disabled={line==='dial'} aria-label="Стереть цифру" onClick={()=>type(digits.slice(0,-1))}><Delete/></button>
        </div>}
      </div>
    </div>
    {carry&&<img className="call-ghost" src={talking?greetings[carry.index][2]:CHARACTERS[carry.index].imageSrc}
      alt="" style={{left:carry.x,top:carry.y}}/>}
    <GestureHint show={hint} kind="tap" target={green}/>
  </section>;
}
