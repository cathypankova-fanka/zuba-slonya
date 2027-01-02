import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,BookOpen,Check,ChevronLeft,ChevronRight,House,RotateCcw,Volume2,X} from 'lucide-react';
import type {CharacterItem} from '../data/characters';
import {cards,collectCard,colors,myCards,paintNames,primers,type Card,type PrimerKind,type Sheet} from '../data/primer';
import {hangCard,useGift} from '../home/collection';
import {playVoice,whenVoiceIdle} from '../utils/voice';
import {soundEngine as sound} from '../utils/soundEngine';
import {HeroFace,shuffle} from './PlayKit';
import {GestureHint,Plate,sparkleBurst,useStepHint} from './CookKit';
import {TraceInk,TracePrint} from './TraceInk';
import './TraceGame.css';

type Props={kind:PrimerKind;initial?:string;soundEnabled:boolean;character:CharacterItem;home:()=>void};
const star='/assets/design/ui/star.webp';
const basket='/assets/items/play/basket.webp';
const label=(c:Card)=>c.kind==='letters'?'Буква '+c.ch:'Число '+c.ch;
const targetSize='clamp(54px,min(18vmin,16dvh),112px)';

function LetterStrip({list,active,album,pick}:{list:Card[];active:Card;album:Sheet[];pick:(c:Card)=>void}){
  const scroll=useRef<HTMLDivElement>(null);
  const row=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const el=scroll.current!;
    const center=()=>{
      const mid=row.current?.querySelector<HTMLElement>('[aria-pressed=true]');
      if(mid)el.scrollLeft=mid.offsetLeft+(mid.offsetWidth-el.clientWidth)/2;
    };
    center();
    const resize=new ResizeObserver(center);
    resize.observe(el);
    return ()=>resize.disconnect();
  },[active]);
  function shift(n:number){
    const el=scroll.current!;
    el.scrollBy({left:el.clientWidth*.68*n,behavior:'smooth'});
  }
  return <div className="abc-strip">
    <button aria-label="Листать назад" onClick={()=>shift(-1)}><ChevronLeft/></button>
    <div className="abc-scroll" ref={scroll} onScroll={e=>{
      const el=e.currentTarget,period=row.current!.getBoundingClientRect().width;
      if(!period)return;
      const pos=el.scrollLeft+el.clientWidth/2;
      if(pos<period*.65)el.scrollLeft+=period;
      else if(pos>period*2.35)el.scrollLeft-=period;
    }}>
      {[0,1,2].map(n=><div key={n} ref={n===1?row:undefined} aria-hidden={n!==1} className="abc-row">
        {list.map((c,i)=><button key={c.key} tabIndex={n===1?0:-1} className="abc-block" aria-pressed={c===active}
          aria-label={label(c)} onClick={()=>pick(c)} style={{'--hue':colors[i%5]} as React.CSSProperties}>
          {c.ch}{album.some(s=>s.id===c.key)&&<img src={star} alt=""/>}
        </button>)}
      </div>)}
    </div>
    <button aria-label="Листать вперёд" onClick={()=>shift(1)}><ChevronRight/></button>
  </div>;
}

function Album({list,album,close,pick}:{list:Card[];album:Sheet[];close:()=>void;pick:(c:Card)=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  return <dialog className="abc-album" ref={dialog} aria-label="Мои карточки" onCancel={close}
    onClick={e=>{if(e.target===dialog.current)close()}}>
    <div><button className="abc-close" aria-label="Закрыть альбом" onClick={close}><X/></button>
      {list.map((c,i)=>{
        const page=album.find(s=>s.id===c.key);
        return <button key={c.key} aria-label={label(c)} className="abc-card" data-earned={!!page}
          onClick={()=>pick(c)} style={{color:colors[i%5]}}>
          {page?<TracePrint card={c} paint={page.ink}/>:c.ch}
        </button>;
      })}
    </div>
  </dialog>;
}

function Word({card}:{card:Card}){
  const text=card.word.toUpperCase();
  return <strong className="abc-word" style={{'--length':text.length} as React.CSSProperties}>
    {Array.from(text).map((ch,i)=><span key={i} data-focus={ch===card.ch}>{ch}</span>)}
  </strong>;
}

function Apples({card,picked,drawn,audio}:{card:Card;picked:number;drawn:boolean;audio:boolean}){
  // Let the child carry on playing while the helper catches up. The generic
  // voice queue keeps only its last request, so issue one count per idle event.
  const [spoken,mark]=useState(0);
  const [lit,light]=useState(0);
  useLayoutEffect(()=>{
    if(!audio||!picked)return;
    let active=true;
    whenVoiceIdle(()=>{
      if(!active)return;
      if(spoken>=picked){light(0);return}
      const next=spoken+1;
      light(next);mark(next);playVoice('d_'+next,true);
    });
    return ()=>{active=false};
  },[picked,spoken,audio]);
  const n=Number(card.ch);
  return <div className="abc-count" data-counting={drawn}>
    <div className="abc-fruit" style={{'--cols':Math.max(1,n<=3?n:Math.ceil(n/2))} as React.CSSProperties}>
      {Array.from({length:n},(_,i)=><span key={i} data-saying={audio&&i+1===lit} data-filled={!drawn||i<picked}>
        <img src={card.src} alt=""/></span>)}
    </div>
    <span className="abc-basket"><img key={picked} src={basket} alt=""/><b>{drawn?picked:n}</b></span>
  </div>;
}

function Page({card,character,audio,home,paint,brush,album,save,open,covered,pick}:{
  card:Card;character:CharacterItem;audio:boolean;home:()=>void;paint:number;brush:(ink:number)=>void;
  album:Sheet[];save:(s:Sheet[])=>void;open:()=>void;covered:boolean;pick:(card:Card)=>void;
}){
  const list=primers[card.kind],number=card.kind==='numbers',zero=card.id==='0';
  const [drawn,finish]=useState(false);
  const [picked,count]=useState(0);
  const [tryAgain,retry]=useState('');
  const [bounce,pop]=useState(0);
  // A touch on the last sticker can generate a compatibility click after
  // its button has been replaced by the two reward buttons.
  const rewardTap=useRef(false);
  const winAction=(action:()=>void)=>({
    onPointerDown:()=>{rewardTap.current=true},
    onPointerCancel:()=>{rewardTap.current=false},
    onClick:(e:React.MouseEvent)=>{if(!e.detail||rewardTap.current)action();rewardTap.current=false},
  });
  const choices=useMemo(()=>number?[card]:shuffle([card,...shuffle(list.filter(c=>c!==card)).slice(0,2)]),[card]);
  const won=drawn&&(number?picked===Number(card.ch):picked===1);
  const bonus=drawn&&!won;
  const target=useRef<HTMLButtonElement>(null);
  const from=useRef<HTMLButtonElement>(null);
  const hint=useStepHint(card.key+'-'+picked+'-'+tryAgain,2400,4800,bonus&&!covered);
  const next=()=>pick(list[(list.indexOf(card)+1)%list.length]);
  useGift(drawn);
  const speak=()=>{pop(n=>n+1);playVoice(card.voice,audio,undefined,'replace')};
  function reward(){
    save(collectCard(card.key,paint));
    sound.playGameReward(audio);
    const r=target.current!.getBoundingClientRect();
    sparkleBurst(r.x+r.width*.5,r.y+r.height*.54,28);
  }
  function traced(){
    finish(true);
    speak();
    if(zero)reward();else sound.playStickerChime(audio);
  }
  function give(c:Card){
    if(!bonus)return;
    if(c!==card){
      retry(c.key);sound.playGamePop(audio,1);speak();return;
    }
    const n=picked+1;
    count(n);retry('');
    if(!number)playVoice('tr_ok',audio);
    if(!number||n===Number(card.ch))reward();
    else sound.playGamePop(audio,n);
  }
  const emotion=won?'laugh':tryAgain?'surprised':drawn?'joy':'curious';
  const total=album.filter(s=>cards.get(s.id)?.kind===card.kind).length;
  return <>
    <nav className="abc-top">
      <button className="abc-library" onClick={open} aria-label="Открыть альбом">
        <BookOpen/><span><img src={star} alt=""/>{total}</span>
      </button>
      <button className="abc-speaker" onClick={speak} aria-label="Послушать ещё раз">
        <HeroFace key={emotion+bounce} hero={character} emotion={emotion} size="100%"/><Volume2/>
      </button>
      <button className="abc-restart" aria-label="Начать заново" onClick={()=>pick(card)}><RotateCcw/></button>
      <button className="abc-next" aria-label="Дальше" onClick={next}><ArrowRight/></button>
    </nav>
    <div className="abc-space">
      <div className="abc-book" data-state={won?'won':drawn?'match':'write'}>
        <div className="abc-left">
          <div className="abc-pens">
            {paintNames.map((name,i)=><button key={name} aria-label={name} aria-pressed={paint===i}
              style={{'--hue':colors[i]} as React.CSSProperties} onClick={()=>{
                brush(i);sound.playTapPop(audio,i);
                if(won)save(collectCard(card.key,i));
              }}><i/>{paint===i&&<Check/>}</button>)}
          </div>
          <TraceInk card={card} paint={paint} audio={audio} covered={covered} done={drawn} finish={traced}/>
        </div>
        <div className="abc-rings" aria-hidden>{[0,1,2,3,4].map(i=><i key={i}/>)}</div>
        <button ref={target} className="abc-right" aria-label={number&&bonus?'Положить яблоко':number?'Послушать число':card.word}
          onClick={()=>{if(number&&bonus)give(card);else speak()}}>
          {number?<Apples audio={audio} card={card} picked={picked} drawn={drawn}/>:<>
            <span className="abc-picture">
              <img key={won?'stuck':bounce} src={card.src} alt="" draggable={false}/>
              {bonus&&<span className="abc-question">?</span>}
            </span>
            <Word card={card}/>
          </>}
          {won&&<img className="abc-prize" src={star} alt="Готово"/>}
        </button>
      </div>
    </div>
    <div className="abc-foot">
      {!drawn?<LetterStrip active={card} list={list} album={album} pick={pick}/>:
        won?<div className="abc-win">
          <button className="abc-hang" aria-label="Повесить карточку в домике" {...winAction(()=>{hangCard(card.key);home()})}>
            <TracePrint card={card} paint={paint}/><House/>
          </button>
          <button className="abc-next" aria-label={number?'Следующее число':'Следующая буква'} {...winAction(next)}>
            {list[(list.indexOf(card)+1)%list.length].ch}<ArrowRight/>
          </button>
        </div>:
        <div className="abc-picks">
          {choices.map(c=><span key={c.key} data-guide={!!tryAgain&&c===card}>
            <Plate label={number?'Яблоко':'Наклейка — '+c.word} src={c.src} size={targetSize}
              badge={number?Number(card.ch)-picked:undefined} plateRef={c===card?from:undefined}
              target={target} onPick={()=>give(c)} onDrop={()=>give(c)} wrong={tryAgain===c.key}/>
          </span>)}
          <GestureHint show={hint} kind="drag" target={target} from={from} itemSrc={card.src}/>
        </div>}
    </div>
  </>;
}

export function TraceGame({kind,initial,character,soundEnabled:audio,home}:Props){
  const list=primers[kind];
  const [album,save]=useState(myCards);
  const [paint,brush]=useState(()=>album.find(s=>s.id===initial)?.ink??5);
  const [card,select]=useState(()=>list.find(c=>c.key===initial)??list[kind==='numbers'?1:0]);
  const [round,reset]=useState(0);
  const [covered,cover]=useState(false);
  useEffect(()=>{playVoice(kind==='numbers'?'nu_trace':'le_trace',audio)},[kind,audio]);
  function pick(c:Card){
    cover(false);
    select(c);
    reset(r=>r+1);
    sound.playGameFlip(audio);
    playVoice(c.voice,audio,undefined,'replace');
  }
  return <section className="abc" aria-label={kind==='numbers'?'Цифры':'Буквы'} data-letter={card.ch}>
    <Page key={round} {...{card,character,audio,home,paint,brush,album,save,covered,pick}} open={()=>cover(true)}/>
    {covered&&<Album list={list} album={album} close={()=>cover(false)} pick={pick}/>}
  </section>;
}
