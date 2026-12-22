import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { CharacterItem } from '../data/characters';
import { soundEngine } from '../utils/soundEngine';
import { CookScreen, GestureHint, HintKind, Plate, sparkleBurst, useStepHint } from './CookKit';
import { Celebrate, P, say, shuffle, useSteps } from './PlayKit';

/** Стирка: грязные вещички в машинку → порошок → кнопка → крутится → развесить на верёвке. */

const STEPS = ['load', 'soap', 'start', 'spin', 'hang', 'done'] as const;
const VOICES = { load: 'ld_load', soap: 'ld_soap', start: 'ld_start', spin: 'ld_spin', hang: 'ld_hang' };
const CLOTHES = [
  { id: 'sock', name: 'Носочек' }, { id: 'tshirt', name: 'Футболочка' }, { id: 'dress', name: 'Платьице' },
  { id: 'pants', name: 'Штанишки' }, { id: 'towel', name: 'Полотенчико' }, { id: 'hat', name: 'Шапочка' }, { id: 'sweater', name: 'Свитерок' },
];
const N = 4;

const Dirty: React.FC<{ id: string; clean?: boolean; className?: string; style?: React.CSSProperties }> = ({ id, clean, className = '', style }) => (
  <div className={`relative ${className}`} style={style}>
    <img src={P(id)} alt="" draggable={false} className="w-full h-full object-contain pointer-events-none" />
    {!clean && [0, 1, 2].map((k) => <span key={k} className="absolute rounded-full pointer-events-none" style={{ left: `${25 + k * 18}%`, top: `${30 + (k % 2) * 22}%`, width: '20%', height: '16%', background: 'rgba(110,70,30,.55)', filter: 'blur(1px)' }} />)}
  </div>
);
const dirtySrc = (id: string) => P(id);

export const LaundryMission: React.FC<{ character: CharacterItem; soundEnabled: boolean }> = ({ character, soundEnabled }) => {
  const { idx, step, doneFx, next, restart: restartSteps } = useSteps(STEPS, soundEnabled, VOICES);
  const [runKey, setRunKey] = useState(0);
  const set = useMemo(() => shuffle(CLOTHES).slice(0, N), [runKey]);
  const [inside, setInside] = useState<string[]>([]);
  const [soap, setSoap] = useState(false);
  const [hung, setHung] = useState<(string|null)[]>(Array(N).fill(null));
  const [popped,setPopped]=useState<number[]>([]);
  const [spinAngle, setSpinAngle] = useState(0);
  const washerRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const plateEls = useRef<Record<string, HTMLButtonElement | null>>({});
  const hintFrom = useRef<HTMLButtonElement | null>(null);

  const restart = () => { setInside([]); setSoap(false); setHung(Array(N).fill(null)); setPopped([]);setSpinAngle(0); setRunKey((k) => k + 1); restartSteps(); };

  const load = (id: string) => {
    if (doneFx || inside.includes(id)) return;
    soundEngine.playGamePop(soundEnabled, 3 + inside.length);
    const n = [...inside, id]; setInside(n);
    if (n.length === N) window.setTimeout(() => next(), 500);
  };
  const addSoap = () => { if (soap || doneFx) return; soundEngine.playGamePop(soundEnabled, 7); setSoap(true); window.setTimeout(() => next(), 600); };
  const press = () => { if (step !== 'start' || doneFx) return; soundEngine.playGameOk(soundEnabled); next(); };
  useEffect(() => {
    if (step !== 'spin') return;
    const clean=window.setTimeout(()=>setSpinAngle(1440),2300);
    const finish=window.setTimeout(()=>next(),4600);
    return ()=>{clearTimeout(clean);clearTimeout(finish)};
  }, [step,next]);

  const hang = (id: string, x?:number) => {
    if (doneFx || hung.includes(id)) return;
    const r=lineRef.current?.getBoundingClientRect();
    const pos=r&&x!==undefined?((x-r.left)/r.width*100-17)/22:0;
    const slot=hung.map((v,i)=>i).filter(i=>!hung[i]).sort((a,b)=>Math.abs(a-pos)-Math.abs(b-pos))[0];
    if(slot===undefined)return;
    soundEngine.playGamePop(soundEnabled,5+slot);
    const n=[...hung];n[slot]=id;setHung(n);
    if(n.every(Boolean))next('ld_ok');
  };
  const pop=(i:number,e:React.MouseEvent)=>{
    setPopped(old=>[...old,i]);
    const r=e.currentTarget.getBoundingClientRect();
    sparkleBurst(r.left+r.width/2,r.top+r.height/2,7);
    soundEngine.playGamePop(soundEnabled,i+3);
  };

  const showGesture = useStepHint(step, 2400, 7000, step !== 'spin' && step !== 'done' && !doneFx);
  let hintKind: HintKind = 'drag';
  let hintTarget: React.RefObject<Element | null> = washerRef;
  let hintItem: string | undefined;
  hintFrom.current = null;
  const nextLoad = set.find((c) => !inside.includes(c.id));
  const nextHang = set.find((c) => !hung.includes(c.id));
  if (step === 'load' && nextLoad) { hintItem = dirtySrc(nextLoad.id); hintFrom.current = plateEls.current[nextLoad.id] ?? null; }
  else if (step === 'soap') { hintItem = P('detergent'); hintFrom.current = plateEls.current.soap ?? null; }
  else if (step === 'start') { hintKind = 'tap'; hintTarget = btnRef; }
  else if (step === 'hang' && nextHang) { hintTarget = lineRef; hintItem = P(nextHang.id); hintFrom.current = plateEls.current[`h_${nextHang.id}`] ?? null; }

  const pRef = (k: string) => (el: HTMLButtonElement | null) => { plateEls.current[k] = el; };
  const tray =
    step === 'load' ? set.map((c) => <Plate key={c.id} src={dirtySrc(c.id)} label={c.name} plateRef={pRef(c.id)} onPick={() => load(c.id)} target={washerRef} onDrop={() => load(c.id)} dim={inside.includes(c.id)} />)
    : step === 'soap' ? <Plate src={P('detergent')} label="Порошок" plateRef={pRef('soap')} onPick={addSoap} target={washerRef} onDrop={addSoap} />
    : step === 'hang' ? set.map((c) => <Plate key={c.id} src={P(c.id)} label={c.name} plateRef={pRef(`h_${c.id}`)} onPick={() => hang(c.id)} target={lineRef} onDrop={x => hang(c.id,x)} dim={hung.includes(c.id)} />)
    : undefined;

  const WASH = 'min(72vw,55vh,480px)';
  const washed = idx >= 4;
  return (
    <CookScreen homeScene stepKey={step === 'hang' || step === 'done' ? step : 'wash'} stepIdx={idx} total={STEPS.length} done={doneFx}
      bg={washed?"url('/assets/design/bg/garden.webp') center / cover":"url('/assets/design/bg/bathroom.webp') center / cover"} tray={tray}>
      {(step === 'load' || step === 'soap' || step === 'start' || step === 'spin') && (
        <div ref={washerRef} className={`laundry-machine relative ${step === 'spin' ? 'animate-[wiggle_0.2s_infinite]' : ''}`} style={{ width: WASH, height: `calc(${WASH} * 1.148)` }}>
          <img src={P('washer')} alt="" draggable={false} className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
          {/* барабан за стеклом */}
          <div className="absolute rounded-full overflow-hidden pointer-events-none" style={{ left: '22%', top: '33%', width: '52%', height: '45%' }}>
            <div className="absolute inset-0" style={{ animation:step==='spin'?'drum-roll 4.6s ease-in-out both':undefined }}>
              {inside.map((id, i) => <Dirty key={id} id={id} clean={step === 'spin' && spinAngle > 1200} className="absolute animate-pop-in" style={{ width: '46%', height: '46%', left: `${[8, 46, 10, 44][i]}%`, top: `${[10, 12, 48, 46][i]}%` }} />)}
            </div>
            {soap && <img src={P('foam')} alt="" className="absolute inset-x-0 bottom-0 w-full animate-pop-in" style={{ opacity: step === 'spin' ? 0.85 : 0.7 }} />}
            <div className="absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle at 35% 30%, rgba(255,255,255,.35), rgba(120,170,220,.15) 60%)' }} />
          </div>
          {step==='spin'&&[[-6,20],[84,38],[1,62],[76,68],[33,11],[39,71]].map(([x,y],i)=>!popped.includes(i)&&
            <button type="button" className="wash-bubble" aria-label="Лопнуть пузырь" key={i} style={{left:x+'%',top:y+'%',animationDelay:-i*.4+'s'}}
              onClick={e=>pop(i,e)}/>)}
          <button ref={btnRef} type="button" aria-label="Кнопка стиралки" onClick={press}
            className={`absolute rounded-full border-[5px] border-white shadow-xl ${step === 'start' ? 'bg-[#22C55E] animate-pulse' : 'bg-[#86EFAC]'}`}
            style={{ right: '8%', top: '6%', width: '16%', aspectRatio:'1',display:'grid',placeItems:'center' }} disabled={step!=='start'}><Play color="white" fill="white" size="68%"/></button>
        </div>
      )}

      {(step === 'hang') && (
        <div ref={lineRef} className="fresh-line relative">
          <div className="absolute left-0 right-0 top-[12%] h-[6px] rounded-full bg-[#ffecb5]" style={{ boxShadow: '0 3px 4px rgba(0,0,0,.2)' }} />
          <div className="absolute left-0 top-[4%] w-[3%] h-[96%] line-post rounded" />
          <div className="absolute right-0 top-[4%] w-[3%] h-[96%] line-post rounded" />
          {hung.map((id, i) => id ? (
            <div key={id} className="absolute animate-pop-in" style={{ left: `${8 + i * 22}%`, top: '10%', width: '20%' }}>
              <img src={P('peg')} alt="" className="absolute left-[36%] -top-[14%] w-[28%] z-10" />
              <img src={P(id)} alt="" className="w-full origin-top" style={{ animation: 'line-sway 2.4s ease-in-out infinite alternate', animationDelay: `${i * 0.3}s` }} />
            </div>
          ):<button key={i} className="empty-peg" aria-label={'Прищепка '+(i+1)} style={{left:(8+i*22)+'%'}}
            onClick={()=>{const r=lineRef.current?.getBoundingClientRect();if(nextHang&&r)hang(nextHang.id,r.left+r.width*(.17+.22*i))}}>
            <img src={P('peg')} alt=""/>
          </button>)}
        </div>
      )}

      {step === 'done' && (
        <Celebrate hero={character} runKey={runKey} soundEnabled={soundEnabled} onRestart={restart}>
          <div className="flex gap-[1vmin]">{set.map((c) => <img key={c.id} src={P(c.id)} alt="" className="w-[9vmin] h-[9vmin] object-contain" />)}</div>
        </Celebrate>
      )}

      <GestureHint show={showGesture} kind={hintKind} target={hintTarget} from={hintKind === 'drag' ? hintFrom : undefined} itemSrc={hintItem} />
    </CookScreen>
  );
};
