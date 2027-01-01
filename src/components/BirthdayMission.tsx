import React,{useEffect,useRef,useState} from 'react';
import {CakeSlice,Check,Mic,MicOff,RotateCcw,Users,Wind} from 'lucide-react';
import {CHARACTERS,type CharacterItem} from '../data/characters';
import {hasEmotion,emotionUrl} from '../data/emotionAssets';
import {hasReactionAnim,reactionAnimUrl} from '../data/reactionAssets';
import {bringFriends,club,hangPhoto,loft,useGift,type Print} from '../home/collection';
import {Window} from '../home/Neighborhood';
import {firstPicture,PhotoStudio} from '../home/PhotoStudio';
import {partyCake} from '../utils/partyCake';
import {soundEngine as sound} from '../utils/soundEngine';
import {useBlow} from '../utils/useBlow';
import {playVoice} from '../utils/voice';
import {GestureHint,sparkleBurst,useStepHint} from './CookKit';
import {useHold} from './PlayKit';
import {useCarry} from './useCarry';
import './birthday.css';

const voices={decor:'bd_start',balloons:'bd_balloons',cake:'bd_candles',blow:'bd_blow',gift:'bd_gift',party:'bd_party'};
type Step=keyof typeof voices;
const toy=(id:string)=>'/assets/items/party/'+id+'.webp';
const bunting=toy('bunting');
const balloons=[toy('balloon_red'),toy('balloon_blue'),toy('balloon_yellow'),club('gold')];
const candles=['pink','blue','yellow','green','purple','red'].map(id=>'/assets/cake/candles/'+id+'.webp');
const gifts=['red','blue','green'].map(id=>toy('gift_'+id));
const styles=['pink','mint','chocolate','blue','white','yellow'].map(id=>'/assets/cake/cakes/'+id+'.webp');
const colors=['Розовая','Голубая','Жёлтая','Зелёная','Фиолетовая','Красная'];
const flagColors=['Весенние','Морские','Ягодные'];
const tints=[0,95,243];
type Props={character:CharacterItem;soundEnabled:boolean;home:()=>void};

function Breath({puff,close}:{puff:(n:number)=>void;close:()=>void}){
  const mic=useBlow(true,puff);
  return <button aria-label="Выключить микрофон" className="party-mic" onClick={close} data-status={mic.status}>
    {mic.status==='denied'?<MicOff/>:<Mic style={{scale:1+mic.level*.3}}/>}
  </button>;
}
export function BirthdayMission(props:Props){
  const [round,replay]=useState(0);
  return <Party key={round} {...props} again={()=>replay(round+1)}/>;
}
function Party({character,soundEnabled:audio,home,again}:Props & {again:()=>void}){
  const [friend,choose]=useState(character);
  const [age,setAge]=useState(4);
  const [step,stage]=useState<Step>('decor');
  const [flags,hang]=useState<number[]>([]);
  const [air,float]=useState<number[]>([]);
  const [cake,sponge]=useState(partyCake);
  const [lights,add]=useState<number[]>([]);
  const [gift,wrap]=useState<number|null>(null);
  const [big,grow]=useState(0);
  const [mic,listen]=useState(false);
  const [modal,open]=useState<'choose'|'photo'|null>(null);
  const [mood,react]=useState(false);
  const face=useRef<HTMLButtonElement>(null);
  const prop=useRef<HTMLButtonElement>(null);
  const blow=useRef<HTMLButtonElement>(null);
  const tray=useRef<HTMLButtonElement>(null);
  const shutter=useRef<HTMLButtonElement>(null);
  const surface=useRef<HTMLDivElement>(null);
  const power=useRef(0);
  const party=step==='party';
  const decorating=step==='decor';
  const inflating=step==='balloons';
  const lit=step==='blow';
  const next=decorating&&flags.length===3?'balloons':inflating&&air.length===3?'cake':
    step==='cake'&&lights.length===age?'blow':step==='gift'&&gift!==null?'party':null;
  useGift(party);
  useEffect(()=>{
    if(!next)return;
    const t=setTimeout(()=>{stage(next);listen(false);power.current=0},next==='blow'?850:650);
    return ()=>clearTimeout(t);
  },[next]);
  const targetAge=step==='cake'?age:null;
  useEffect(()=>{
    const timer=setTimeout(()=>{
      playVoice(voices[step],audio,undefined,'replace');
      if(targetAge)playVoice('d_'+targetAge,audio);
      if(step==='decor')playVoice('hero_'+friend.id,audio);
      if(step==='party'){sparkleBurst(innerWidth*.52,innerHeight*.45,44);sound.playGameReward(audio)}
    },180);
    return ()=>clearTimeout(timer);
  },[step,friend.id,audio,targetAge]);
  const count=decorating?flags.length:inflating?air.length:lights.length;
  const total=step==='cake'||lit?age:3;
  const celebrate=()=>{
    if(next||party)return;
    sound.playGameOk(audio);
    const r=prop.current?.getBoundingClientRect();
    if(r)sparkleBurst(r.left+r.width*.5,r.top+r.height*.33,17);
  };
  const place=(i:number)=>{
    if(next||modal)return;
    if(decorating){hang([...flags,i]);sound.playCakePlace(audio)}
    if(inflating){
      grow(0);float([...air,i]);power.current=0;sound.playBubblePop(audio);
    }
    if(step==='cake'){
      add([...lights,i]);sound.playGamePop(audio,4+count);
      playVoice('d_'+(count+1),audio,undefined,'replace');
    }
    if(lit){celebrate();listen(false);stage('gift');power.current=0}
    if(step==='gift'){wrap(i);celebrate()}
  };
  const puff=(amount:number)=>{
    if(next||modal||(!lit&&!inflating))return;
    const prev=power.current;
    power.current+=amount;
    if(power.current>=1){place(air.length);return}
    if(inflating&&Math.floor(power.current*5)!==Math.floor(prev*5))sound.playGamePop(audio,4+air.length);
    grow(power.current);
  };
  const hold=useHold(inflating&&!next,dt=>puff(dt*.98));
  const options=decorating?[bunting,bunting,bunting]:inflating?balloons:step==='cake'?candles:step==='gift'?gifts:[];
  const {carry,bind}=useCarry((i,p)=>{
    if(p){
      const r=surface.current?.getBoundingClientRect();
      if(!r||p.x<r.left-20||p.x>r.right+20||p.y<r.top-40||p.y>r.bottom+20)return;
    }
    place(i);
  });
  const image=party?'dance':gift!==null?'partypop':lit?'blow':mood?'peekaboo':'';
  const hint=useStepHint(step,2700,6500,!next&&!modal);
  const subjects=[friend.id,'baby',character.id,'bunny','fox'];
  const visit=(pic?:Print)=>{
    bringFriends([...new Set(subjects)].slice(0,2).concat(pic?.people.map(f=>f.id)??[]),loft);
    if(pic)hangPhoto(pic.key);
    home();
  };
  const label=(i:number)=>decorating?flagColors[i]+' флажки':inflating?'Надуть шарик '+(i+1):
    step==='cake'?colors[i]+' свечка':'Выбрать подарок '+(i+1);
  const night=lit||step==='gift'||party;
  return <section className="tree-party" data-step={step} style={{backgroundImage:'url('+club(night?'night':'day')+')'}}>
    <div className="party-flags">{flags.map((h,i)=><img src={bunting} alt="" key={i} style={{filter:'hue-rotate('+tints[h]+'deg)'}}/>)}</div>
    <div className="party-scene" ref={surface}>
      {air.map((n,i)=><img key={i} src={balloons[n]} className={'party-up party-up-'+i} alt=""/>)}
      <button ref={face} className="party-friend" data-friend={friend.id}
        aria-label={'Именинник — '+friend.name} onClick={()=>{
          if(decorating)open('choose');
          else if(step==='gift')place(0);
          else{react(!mood);sound.playTapPop(audio,4);if(party)sparkleBurst(innerWidth/2,innerHeight/2,38)}
        }}>
        <img key={image} alt={friend.name} src={image&&hasReactionAnim(friend.id,image)?reactionAnimUrl(friend.id,image):
          hasEmotion(friend.id,'joy')?emotionUrl(friend.id,'joy'):friend.imageSrc}/>
        <img alt="" src="/assets/items/accessories/party_hat.webp"/>
        {decorating&&<span><Users/>{friend.name}</span>}
      </button>
      <div className="party-stand">
        <img alt="" src={club('buffet')}/>
        {decorating?<button className="party-prop" ref={prop} aria-label="Повесить флажки" onClick={()=>place(flags.length)}>
          <img alt="" src={bunting}/></button>:
        inflating?<button className="party-prop" ref={prop} aria-label="Шарик" {...hold.bind}
          onClick={()=>puff(.42)}>
          {air.length<3&&<img alt="" style={{scale:.54+big*.46}} src={balloons[air.length]}/>}</button>:
        step==='gift'||party?<button className="party-prop" ref={prop} aria-label="Подарок" onClick={()=>party?open('photo'):place(0)}>
          <img alt="" src={gift===null?gifts[0]:party?toy('gift_open'):gifts[gift]}/>
          {party&&<img className="party-prize" src={club(['snap','disco','pinata'][gift??0])} alt=""/>}</button>:
        <button ref={prop} className="party-prop party-cake" aria-label="Торт" onClick={()=>place(count%6)}>
          <img src={cake} alt=""/>
          <span className="party-lights">{Array.from({length:age},(_,j)=>
            <span key={j} className="party-stick">
              {lights[j]===undefined?<i/>:<img src={candles[lights[j]]} alt=""/>}
              {lit&&<b style={{rotate:-big*36+'deg'}}/>}
            </span>)}
          </span>
        </button>}
      </div>
    </div>
    {!party&&step!=='gift'&&<div className="party-score">
      {step==='cake'||lit?<button aria-label="Выбрать другой торт" onClick={()=>{
        sponge(styles[(styles.indexOf(cake)+1)%styles.length]);sound.playGameFlip(audio);
      }}><CakeSlice/>{age}</button>:Array.from({length:total},(_,i)=><i key={i} data-ready={i<count}/>)}
    </div>}
    {(inflating||lit)&&(mic?<Breath close={()=>listen(false)} puff={v=>puff(v*.049)}/>:
      <button aria-label="Включить микрофон" className="party-mic" onClick={()=>listen(true)}><Mic/></button>)}
    <div className="party-bottom">
      {decorating&&<div className="party-ages">{[1,2,3,4,5,6].map(n=>
        <button key={n} aria-label={'Свечей — '+n} aria-pressed={age===n} onClick={()=>{
          setAge(n);playVoice('d_'+n,audio,undefined,'replace');
        }}>{n}</button>)}</div>}
      <div className="party-tray" key={step}>
        {options.map((src,i)=><button key={i} aria-label={label(i)} {...bind(i)} ref={i===0?tray:undefined}>
          <img alt="" src={src} style={decorating?{filter:'hue-rotate('+tints[i]+'deg)'}:undefined}/>
        </button>)}
        {lit&&<button ref={blow} aria-label="Задуть" onClick={()=>place(0)}><Wind/></button>}
        {party&&<>
          <button aria-label="Ещё раз" onClick={again}><RotateCcw/></button>
          <button ref={shutter} aria-label="Сфотографироваться" onClick={()=>open('photo')}><img alt="" src={club('snap')}/></button>
          <button aria-label="В домик на дереве" onClick={()=>visit()}><img alt="" src={club('loft')}/></button>
        </>}
      </div>
    </div>
    {carry&&options[carry.index]&&<img className="call-ghost" src={options[carry.index]}
      alt="" style={{left:carry.x,top:carry.y,maxHeight:'24vmin'}}/>}
    <GestureHint show={hint} kind={lit||party?'tap':'drag'} target={lit?blow:party?shutter:step==='gift'?face:prop}
      from={lit||party?undefined:tray} itemSrc={options[0]}/>
    {modal==='photo'&&<Window close={()=>open(null)} name="Фотозона">
      <PhotoStudio audio={audio} initial={firstPicture(subjects,loft+1,true)} hang={visit}/>
    </Window>}
    {modal==='choose'&&<Window close={()=>open(null)} name="Кого поздравим">
      <div className="party-guests">{CHARACTERS.map(c=>
        <button key={c.id} aria-label={'Поздравить — '+c.name} aria-pressed={friend.id===c.id} onClick={()=>{choose(c);open(null)}}>
          <img src={c.imageSrc} alt=""/>{friend.id===c.id&&<Check/>}
        </button>)}</div>
    </Window>}
  </section>;
}
