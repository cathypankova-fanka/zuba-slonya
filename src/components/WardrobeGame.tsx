import { BARS, playParade, readSong } from '../utils/paradeSong';
import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { soundEngine } from '../utils/soundEngine';
import { Dress, Face, jewels, PrincessDoll, princesses, readOutfits, Slippers, wardrobeKey } from './PrincessDoll';
import { PrincessSalon } from './PrincessSalon';
import { CircleOff, Undo2 } from 'lucide-react';
import { FairyWings } from './FairyWings';
import { GestureHint,useStepHint } from './CookKit';
import './WardrobeGame.css';

const sections = { dress: 'Платья', jewel: 'Украшения', shoes: 'Туфельки', wings:'Крылья' };
type Kind = keyof typeof sections;
const labels = {
  wings: ['Крылья бабочки','Ледяные крылья','Сиреневые крылья','Солнечные крылья','Мятные крылья','Снять крылья'],
  dress: ['Розовое платье','Звёздное платье','Голубое платье','Ромашки','Пчёлки','Радужное платье'],
  jewel: ['Корона','Диадема','Венок','Бантик','Рог единорога','Заколка'],
  shoes: ['Розовые туфельки','Фиолетовые туфельки','Синие туфельки','Мятные туфельки','Золотые туфельки','Сиреневые туфельки'],
};
function Piece({ kind, id }: {kind: Kind; id: number}) {
  if(kind==='wings')return id===5?<CircleOff color="#c98871" size="65%" className="m-auto"/>:<FairyWings id={id}/>;
  if (kind === 'dress') return <Dress id={id}/>;
  if (kind === 'shoes') return <Slippers id={id}/>;
  return <img src={`/assets/items/accessories/${jewels[id]}.webp`} alt="" draggable={false}/>;
}
type Grab = { pointer: number; id: number; x: number; y: number; moving: boolean };

export function WardrobeGame({ soundEnabled, initialModel=0, start, onRide, onSelect }: {
  soundEnabled: boolean; initialModel?:number; start?:string; onSelect:(model:number)=>void; onRide:(model:number)=>void;
}) {
  const [outfits, setOutfits] = useState(readOutfits);
  const [model, setModel] = useState(initialModel);
  const [salon,setSalon] = useState(start === "salon");
  const [kind, setKind] = useState<Kind>('dress');
  const [show, setShow] = useState(start === 'parade');
  const [note,setNote] = useState<number|null>(null);
  const stopMusic = useRef<()=>void>(()=>{});
  useEffect(()=>{
    if (!show || !soundEnabled) return;
    stopMusic.current = playParade(readSong(),setNote,()=>setNote(null));
    return ()=>{ stopMusic.current(); };
  },[show,soundEnabled]);
  const [grab, setGrab] = useState<Grab | null>(null);
  const [spin, setSpin] = useState(0);
  const [history,setHistory]=useState<{kind:Kind;id:number}[]>([]);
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
  const wear = (id: number) => {
    const old=outfits[model][kind]??5;
    if(old!==id)setHistory(h=>[...h.slice(-29),{kind,id:old}]);
    setOutfits(prev => prev.map((o,i) => i === model ? { ...o, [kind]: id } : o));
    twirl();
  };
  const overDoll=(e:React.PointerEvent)=>{
    const r=doll.current?.getBoundingClientRect();
    return !!r&&e.clientX>r.left-24&&e.clientX<r.right+24&&e.clientY>r.top-22&&e.clientY<r.bottom+22;
  };
  const cancel=()=>{setPreview(false);setGrab(null)};
  const move = (e: React.PointerEvent) => {
    if (!grab || grab.pointer !== e.pointerId) return;
    if (grab.moving || Math.hypot(e.clientX-grab.x,e.clientY-grab.y)>7){
      setPreview(overDoll(e));
      setGrab({ ...grab, x: e.clientX, y: e.clientY, moving: true });
    }
  };
  const drop = (e: React.PointerEvent) => {
    if (!grab || e.pointerId !== grab.pointer) return;
    cancel();
    if ((!grab.moving&&Math.hypot(e.clientX-grab.x,e.clientY-grab.y)<10)||overDoll(e)) wear(grab.id);
  };
  return <main className={`dress-up ${show ? 'parade' : ''}`} aria-label="Гардероб принцесс">
    {salon ? <>
      <div className="models salon-models">
        {princesses.map((name,i)=><button key={i} aria-label={name} aria-pressed={model===i} onClick={()=>choose(i)}><Face id={i}/></button>)}
      </div>
      <PrincessSalon key={model} model={model} soundEnabled={soundEnabled} outfit={outfits[model]}
      onChange={marks => setOutfits(prev => prev.map((o,i) => i === model ? {...o,marks} : o))}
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
        <span key={model+'-'+spin}><PrincessDoll id={model} outfit={preview&&grab?{...outfits[model],[kind]:grab.id}:outfits[model]}/></span>
      </button>
      <div className="closet">
        <div className="closet-tabs">{(Object.keys(sections) as Kind[]).map(k =>
          <button type="button" key={k} aria-label={sections[k]} aria-pressed={kind===k}
            onClick={() => { setKind(k); cancel(); soundEngine.playGameFlip(soundEnabled); }}>
            <Piece kind={k} id={k === 'jewel' ? 0 : k === 'shoes' ? 1 : 0}/>
          </button>)}</div>
        <div className="closet-shelves" key={kind}>
          {labels[kind].map((name,i) => <button type="button" key={name}
            ref={i===((outfits[model][kind]??5)+1)%6?suggest:undefined}
            data-lifted={grab?.moving&&grab.id===i}
            aria-label={name} aria-pressed={(outfits[model][kind]??5) === i}
            onPointerDown={e => {
              if (!e.isPrimary || e.button !== 0 || grab) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setPreview(false);
              soundEngine.playGamePop(soundEnabled,i+2);
              setGrab({pointer:e.pointerId,id:i,x:e.clientX,y:e.clientY,moving:false});
            }}
            onPointerMove={move} onPointerUp={drop} onPointerCancel={cancel} onLostPointerCapture={cancel}
            onClick={e => { if (!e.detail) wear(i); }}>
            <Piece kind={kind} id={i}/>
          </button>)}
        </div>
      </div>
      <button type="button" className="closet-salon" aria-label="Салон принцессы" onClick={()=>{setGrab(null);setSalon(true);soundEngine.playGameFlip(soundEnabled);}}>
        <img src="/assets/princess/markers/face.webp" alt=""/>
      </button>
      <button type="button" className="closet-ride" aria-label="Лифт принцесс" onClick={()=>onRide(model)}>
        <img src="/assets/princess/markers/lift.webp" alt=""/>
      </button>
      <button type="button" aria-label="Показ мод" className="start-parade" onClick={() => {
        setShow(true); setGrab(null); soundEngine.playGameReward(soundEnabled);
        void confetti({ particleCount: 85, spread: 120, origin:{y:.63}, zIndex:80 });
      }}>
        <img src="/assets/design/ui/btn_check.webp" alt=""/>
      </button>
      {history.length>0&&<button aria-label="Отменить примерку" className="closet-undo" onClick={()=>{
        const last=history[history.length-1];
        setHistory(history.slice(0,-1));
        setOutfits(prev=>prev.map((o,i)=>i===model?{...o,[last.kind]:last.id}:o));
        setKind(last.kind);soundEngine.playGameFlip(soundEnabled);
      }}><Undo2/></button>}
      <GestureHint show={hint} kind="drag" from={suggest} target={doll} noRing/>
      {grab?.moving && !preview && <div className="closet-ghost" style={{left:grab.x,top:grab.y}}><Piece kind={kind} id={grab.id}/></div>}
    </>}
  </main>;
}
