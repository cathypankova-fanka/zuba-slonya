import { award } from '../home/collection';
import { BARS, playParade, readSong } from '../utils/paradeSong';
import { useMusicBreak } from '../utils/backgroundMusic';
import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { soundEngine } from '../utils/soundEngine';
import { Face, PrincessDoll, princesses, readOutfits, tryOn, Outfit, wardrobeKey } from './PrincessDoll';
import { PrincessSalon } from './PrincessSalon';
import { Undo2, Shuffle } from 'lucide-react';
import {Kind,labels,sections} from './Clothes';
import {ClothesRail,Grab,Piece} from './ClothesRail';
import { GestureHint,useStepHint } from './CookKit';
import './WardrobeGame.css';

export function WardrobeGame({ soundEnabled, initialModel=0, start, onRide, onSelect }: {
  soundEnabled: boolean; initialModel?:number; start?:string; onSelect:(model:number)=>void; onRide:(model:number)=>void;
}) {
  const [outfits, setOutfits] = useState(readOutfits);
  const [model, setModel] = useState(initialModel);
  const [salon,setSalon] = useState(start === "salon");
  const [kind, setKind] = useState<Kind>('dress');
  const [show, setShow] = useState(start === 'parade');
  useMusicBreak(show);
  const [note,setNote] = useState<number|null>(null);
  const stopMusic = useRef<()=>void>(()=>{});
  useEffect(()=>{
    if (!show || !soundEnabled) return;
    stopMusic.current = playParade(readSong(),setNote,()=>setNote(null));
    return ()=>{ stopMusic.current(); };
  },[show,soundEnabled]);
  const [grab, setGrab] = useState<Grab | null>(null);
  const [spin, setSpin] = useState(0);
  const [history,setHistory]=useState<{kind:Kind;old:Outfit}[]>([]);
  const [preview,setPreview]=useState(false);
  const suggest=useRef<HTMLButtonElement>(null);
  const hint=useStepHint(model+'-'+kind,4500,9500,!grab&&!show&&!salon&&!history.length);
  const doll = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    try { localStorage.setItem(wardrobeKey, JSON.stringify(outfits)); } catch { /* Session only. */ }
  }, [outfits]);
  const choose = (i: number) => {
    setPreview(false);setHistory([]);setNote(null); setShow(false); setModel(i); onSelect(i); setGrab(null);
    soundEngine.playGamePop(soundEnabled, i + 3);
  };
  const twirl = () => {
    setSpin(v => v + 1);
    soundEngine.playStickerChime(soundEnabled);
    const r = doll.current?.getBoundingClientRect();
    if (r) void confetti({ origin: { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height * .6) / innerHeight },
      particleCount: 19, startVelocity: 18, ticks: 58, spread: 140, shapes: ['star'], colors: ['#fff6b8','#ff94ce','#ffd03b'], zIndex: 80 });
  };
  const current=outfits[model];
  const replace=(look:Outfit)=>{
    setHistory(h=>[...h.slice(-29),{kind,old:current}]);
    setOutfits(prev=>prev.map((o,i)=>i===model?look:o));twirl();
  };
  const wear=(id:number)=>replace(tryOn(current,kind,id));
  const cancel=()=>{setPreview(false);setGrab(null)};
  const aim=(g:Grab|null)=>{
    if(!g){cancel();return false}
    const r=doll.current?.getBoundingClientRect();
    const fits=!!r&&g.x>r.left-24&&g.x<r.right+24&&g.y>r.top-22&&g.y<r.bottom+22;
    setPreview(fits);setGrab(g);return fits;
  };
  const surprise=()=>{
    const pick=(k:Kind)=>Math.floor(Math.random()*labels[k].length);
    replace({...current,extras:{},dress:pick('dress'),top:pick('top'),bottom:pick('bottom'),shoes:pick('shoes'),
      separate:Math.random()<.45,jewel:pick('jewel'),wings:Math.random()<.5?5:pick('wings'),
      bag:pick('bag'),hand:pick('hand'),ears:pick('ears'),eyes:Math.random()<.65?8:pick('eyes')});
  };
  const selected=kind==='dress'&&current.separate||(['top','bottom'].includes(kind)&&!current.separate)?-1:current[kind]??-1;
  return <main className={`dress-up ${show ? 'parade' : ''}`} aria-label="Гардероб принцесс">
    {salon ? <>
      <div className="models salon-models">
        {princesses.map((name,i)=><button key={i} aria-label={name} aria-pressed={model===i} onClick={()=>choose(i)}><Face id={i}/></button>)}
      </div>
      <PrincessSalon key={model} model={model} soundEnabled={soundEnabled} outfit={outfits[model]}
      onChange={patch => setOutfits(prev => prev.map((o,i) => i === model ? {...o,...patch} : o))}
      done={()=>{setSalon(false);soundEngine.playStickerChime(soundEnabled);}}/></> : show ? <>
      {soundEnabled && <button type="button" className="parade-tune" aria-label={note === null ? 'Сыграть мелодию' : 'Остановить мелодию'}
        style={{background:note === null ? '#7c59d0' : BARS[note].c}} onClick={()=>{
          stopMusic.current();
          if (note === null) stopMusic.current=playParade(readSong(),setNote,()=>setNote(null));
          else setNote(null);
        }}>{note === null ? '♫' : 'Ⅱ'}</button>}
      <div className="princess-parade">{outfits.map((o,i) =>
        <button key={i} type="button" aria-label={princesses[i]} onClick={() => choose(i)} style={{animationDelay: i*.17+'s'}}>
          <PrincessDoll id={i} outfit={o}/>
        </button>)}</div>
      <button className="parade-back" type="button" aria-label="Вернуться к нарядам" onClick={() => choose(model)}>
        <img src="/assets/design/ui/btn_back.webp" alt=""/>
      </button>
    </> : <>
      <div className="models">
        {princesses.map((name,i) => <button key={i} type="button" aria-label={name} aria-pressed={model === i}
          onClick={() => choose(i)}><Face id={i}/></button>)}
      </div>
      <button type="button" ref={doll} className="fitting" data-preview={preview&&!!grab} data-kind={kind} aria-label="Покружиться" onClick={twirl}>
        <span key={model+'-'+spin}><PrincessDoll id={model} outfit={preview&&grab?tryOn(current,kind,grab.id):current}/></span>
      </button>
      <div className="closet">
        <div className="closet-tabs">{(Object.keys(sections) as Kind[]).map(k =>
          <button type="button" key={k} aria-label={sections[k]} aria-pressed={kind===k}
            onClick={() => { setKind(k); cancel(); soundEngine.playGameFlip(soundEnabled); }}>
            <Piece kind={k} id={k === 'jewel' ? 0 : k === 'shoes' ? 1 : 0}/>
          </button>)}</div>
        <ClothesRail key={kind+'-'+model} kind={kind} selected={selected} suggest={suggest} aim={aim} wear={wear}/>
      </div>
      <button type="button" className="closet-mix" aria-label="Наряд-сюрприз" onClick={surprise}><Shuffle/></button>
      <button type="button" className="closet-salon" aria-label="Салон принцессы" onClick={()=>{setGrab(null);setSalon(true);soundEngine.playGameFlip(soundEnabled);}}>
        <img src="/assets/princess/markers/face.webp" alt=""/>
      </button>
      <button type="button" className="closet-ride" aria-label="Лифт принцесс" onClick={()=>onRide(model)}>
        <img src="/assets/princess/markers/lift.webp" alt=""/>
      </button>
      <button type="button" aria-label="Показ мод" className="start-parade" onClick={() => {
        if(history.length)award('wardrobe');
        setShow(true); setGrab(null); soundEngine.playGameReward(soundEnabled);
        void confetti({ particleCount: 85, spread: 120, origin:{y:.63}, zIndex:80 });
      }}>
        <img src="/assets/design/ui/btn_check.webp" alt=""/>
      </button>
      {history.length>0&&<button aria-label="Отменить примерку" className="closet-undo" onClick={()=>{
        const last=history[history.length-1];
        setHistory(history.slice(0,-1));
        setOutfits(prev=>prev.map((o,i)=>i===model?{...last.old,marks:o.marks}:o));
        setKind(last.kind);soundEngine.playGameFlip(soundEnabled);
      }}><Undo2/></button>}
      <GestureHint show={hint} kind="drag" from={suggest} target={doll} noRing/>
      {grab && !preview && <div className="closet-ghost" style={{left:grab.x,top:grab.y}}><Piece kind={kind} id={grab.id}/></div>}
    </>}
  </main>;
}
