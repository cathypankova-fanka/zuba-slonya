import React,{useEffect,useState} from 'react';
import {DoorOpen,Sparkles,Star} from 'lucide-react';
import {soundEngine as sound} from '../utils/soundEngine';
import {sparkleBurst} from '../components/CookKit';
import {art,useHome} from './collection';
import {stationFor,type Cabinet} from './lifeData';
import './scenes.css';

type Props={
  cabinet:Cabinet;
  audio:boolean;
  auto:number;
  cycle:(key:string,n:number)=>void;
  light:()=>void;
  wardrobe:()=>void;
  photo:()=>void;
  enter:()=>void;
  bind:(id:string)=>React.ButtonHTMLAttributes<HTMLButtonElement>;
};
const scenic=(s:string)=>'/assets/items/accessories/'+s+'.webp';
const products:Partial<Record<Cabinet['action'],number>>={
  cook:2,frost:0,grow:0,fish:0,tools:3,market:0,paint:1,read:2,stage:2,sleep:0,shell:3,sail:1,space:1,party:2,
};

function sceneSound(action:Cabinet['action'],n:number,audio:boolean){
  switch(action){
    case 'music':sound.playXylo(audio,[392,523,659,784,880][n%5]);break;
    case 'rain':case 'water':case 'sail':sound.playWaterRinse(audio);break;
    case 'frost':case 'fish':case 'shell':sound.playBubblePop(audio);break;
    case 'cook':sound.playOvenDing(audio);break;
    case 'window':case 'door':case 'tools':sound.playClack(audio,n%3);break;
    case 'market':case 'jump':case 'grow':sound.playGamePop(audio,n%5);break;
    case 'train':case 'float':sound.playCakeWhoosh(audio);break;
    case 'read':case 'stage':sound.playGameFlip(audio);break;
    case 'party':sound.playDrum(audio,'cymbal');break;
    default:sound.playStickerChime(audio);
  }
}

// All play happens in place. The small green play button still enters the full game.
export function Scene({cabinet:c,audio,auto,cycle,light,wardrobe,photo,enter,bind}:Props){
  const home=useHome(),room=home.rooms[home.room],switches=room.switches??{};
  const [stamp,trigger]=useState(0);
  const [show,pop]=useState(false);
  const [treat,offer]=useState('');
  const key=c.key,action=c.action,n=switches[key]??0;
  const closed=!!switches['curtain'+key];
  const outdoor=home.room>=3&&home.room<=5;
  const wet=!!switches['sky'+key];
  const isWindow=action==='window';
  const center=stationFor(home.room,0)===c;
  const cue=center?({jump:'soccer_ball',sail:'whale',party:'music_note'} as Record<string,string>)[action]:null;
  useEffect(()=>{
    if(!stamp)return;
    pop(true);
    const t=setTimeout(()=>pop(false),2600);
    return ()=>clearTimeout(t);
  },[stamp]);
  useEffect(()=>{
    if(!treat)return;
    const t=setTimeout(()=>offer(''),5900);
    return ()=>clearTimeout(t);
  },[treat,stamp]);
  const free=(id:string)=>!home.rooms.some(r=>r.spots.some(s=>s.id===id||s.holds===id));
  function act(e:React.MouseEvent){
    const time=performance.now();
    const next=(n+1)%12;
    sceneSound(action,n,audio);
    if(action==='dress'){wardrobe();return}
    if(action==='photo'){photo();return}
    if(isWindow&&closed){cycle('curtain'+key,0);return}
    cycle(key,next);trigger(time);pop(true);
    const r=e.currentTarget.getBoundingClientRect();
    sparkleBurst(r.left+r.width/2,r.top+r.height*.66,action==='party'?32:10);
    if(action==='door'||isWindow||center&&action==='sail')return;
    const preferred=c.key==='zone13'?1:c.key==='zone31'?0:products[action];
    if(preferred!==undefined){
      const offset=action==='market'||action==='read'||action==='shell'?n:preferred;
      const chosen=[0,1,2,3].map(i=>c.contents[(offset+i)%4]).find(t=>free(t.id));
      offer(chosen?.id??'');
    }
  }
  const offered=c.contents.find(t=>t.id===treat&&free(t.id));
  const open=n%2===1;
  const storm=action==='rain'?open!==wet:wet;
  const active=show||!!auto;
  return <>
    <button className="life-feature" data-feature={action} data-centerpiece={center} aria-label={c.label}
      aria-pressed={open} onClick={act}>
      {cue&&!active&&<img className="life-cue" src={scenic(cue)} alt=""/>}
      <Sparkles className="life-glint" fill="#fff492"/>
      {isWindow&&<span className="life-glass" data-kitchen={home.room===2}>
        <i/><i/>{open&&<img className="life-wing" alt="" src={scenic('butterfly_blue')}/>}
      </span>}
      {action==='door'&&<span className="life-doorway"><i/></span>}
      {action==='shine'&&open&&<span className="life-glow"/>}
      {action==='stage'&&!open&&<img className="life-valance" src="/assets/palace/curtains.webp" alt=""/>}
      {action==='paint'&&n>0&&<img className="life-painting" alt="" src={scenic(['butterfly_blue','unicorn_face','frog_sticker','flower_sticker'][n%4])}/>}
      {action==='sleep'&&open&&<img className="life-sleep" alt="" src={scenic('moon_sticker')}/>}
    </button>
    {action==='door'&&<button className="garden-door life-enter" aria-label="Войти в домик" onClick={enter}><DoorOpen/></button>}
    {isWindow&&<>
      <div className="life-drapes" data-closed={closed} data-kitchen={home.room===2}>
        <i/><i/>
      </div>
      {[-1,1].map(d=><button key={d} className="life-cord" data-edge={d} data-kitchen={home.room===2}
        aria-label={(closed?'Раздвинуть':'Задвинуть')+' шторы '+(d<0?'слева':'справа')}
        onClick={()=>{cycle('curtain'+key,closed?0:1);sound.playCakeWhoosh(audio)}}>
        <Star fill="#ffe574"/>
      </button>)}
    </>}
    {outdoor?<button className="life-weather" aria-label={storm?'Вернуть солнце':'Позвать дождик'}
      onClick={()=>{cycle('sky'+key,wet?0:1);sound.playBubblePop(audio)}}>
      <img alt="" src={scenic(storm?'cloud_sticker':'sun')}/>
    </button>:<button className="life-wall-light" aria-label="Настенная лампа" aria-pressed={!room.night} onClick={light}>
      <img alt="" src="/assets/palace/lamp.webp"/>
    </button>}
    {storm&&<div className="life-rain" aria-hidden>{Array.from({length:26},(_,i)=>
      <i key={i} style={{left:i*4+'%',animationDelay:-(i%8)*.16+'s'}}/>)}</div>}
    {active&&<EventSprites key={auto||stamp} c={c} n={n} central={center}/>}
    {offered&&<button key={offered.id} className="life-take" aria-label={'Взять — '+offered.name} {...bind(offered.id)}>
      <img draggable={false} src={offered.src} alt=""/>
    </button>}
  </>;
}

function EventSprites({c,n,central}:{c:Cabinet;n:number;central:boolean}){
  const a=c.action;
  if(['window','door'].includes(a))return null;
  const sprite=(i:number)=>{
    if(a==='music')return scenic('music_note');
    if(a==='grow')return '/assets/items/play/'+['daisy','rose','tulip','sunflower'][i%4]+'.webp';
    if(a==='sail')return scenic(central?'whale':'sailboat');
    if(a==='train')return scenic('train');
    if(a==='sleep')return scenic('star_sticker');
    if(a==='float')return scenic('hot_air_balloon');
    if(a==='cook')return '/assets/items/soup2/steam.webp';
    if(a==='shine')return scenic('heart_sticker');
    if(a==='tools')return '/assets/workshop/hammer.webp';
    if(a==='jump')return central?scenic('soccer_ball'):c.contents[n%2].src;
    if(a==='photo')return art('rainbow');
    return c.contents[(n+i)%4].src;
  };
  const count=['sail','train','jump','tools','float','read','stage','photo'].includes(a)?1:a==='water'?11:4;
  return <div className="life-event" data-act={central&&a==='sail'?'whale':a} aria-hidden>{Array.from({length:count},(_,i)=>
    <i key={i} style={{'--i':i,'--bias':((i*3)%7-3)*6+'cqw',animationDelay:(i%6)*.14+'s'} as React.CSSProperties}>
      {a!=='water'&&<img alt="" src={sprite(i)}/>}
    </i>)}</div>;
}
