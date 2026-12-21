import { earnSticker } from '../utils/wishes';
import { ArrowDown, ArrowUp, Hand, GripHorizontal } from 'lucide-react';
import { Face } from './PrincessDoll';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CHARACTERS, CharacterItem } from '../data/characters';
import { soundEngine } from '../utils/soundEngine';
import { playVoice } from '../utils/voice';
import { CookScreen, GestureHint, sparkleBurst, useStepHint } from './CookKit';
import { Celebrate, HeroFace, say, shuffle } from './PlayKit';

/**
 * Лифт в замке: башня на 9 этажей, кабинка в шахте и пульт с кнопками 1–9.
 * «Отвези»: пассажир в кабинке просит «мне на этаж N» — жмём кнопку N, лифт едет, этажи считаются вслух.
 * «Забери»: кто-то машет на этаже N — едем туда, пассажир входит, теперь вниз — кнопка 1.
 */

const FLOORS = 9;
type Task = { kind: 'deliver'; hero: CharacterItem; to: number } | { kind: 'pickup'; hero: CharacterItem; from: number };
const SEC_PER_FLOOR = 0.75;

const makeTasks = (guest: CharacterItem): Task[] => {
  const heroes = [guest,...shuffle(CHARACTERS.filter(c=>c.id!==guest.id)).slice(0,4)];
  const floors = shuffle([2, 3, 4, 5, 6, 7, 8, 9]);
  return [
    { kind: 'deliver', hero: heroes[0], to: floors[0] },
    { kind: 'pickup', hero: heroes[1], from: floors[1] },
    { kind: 'deliver', hero: heroes[2], to: floors[2] },
    { kind: 'pickup', hero: heroes[3], from: floors[3] },
    { kind: 'deliver', hero: heroes[4], to: floors[4] },
  ];
};

export const LiftGame: React.FC<{ character: CharacterItem; soundEnabled: boolean; onRide:()=>void }> = ({ character, soundEnabled, onRide }) => {
  const [runKey, setRunKey] = useState(0);
  const tasks = useMemo(() => makeTasks(character), [runKey, character.id]);
  const [ti, setTi] = useState(0);
  const [floor, setFloor] = useState(1); // где кабинка (по окончании поездки)
  const [passing, setPassing] = useState(1);
  const [target, setTarget] = useState(1); // куда едет (для анимации)
  const [moving, setMoving] = useState(false);
  const [doors, setDoors] = useState(true); // двери открыты
  const [inCabin, setInCabin] = useState<CharacterItem | null>(null);
  const [rooms, setRooms] = useState<Record<number, CharacterItem[]>>({});
  const [pickedUp, setPickedUp] = useState(false); // для «забери»: пассажир уже в кабинке
  const [pressed, setPressed] = useState<number | null>(null);
  const [shake, setShake] = useState(0);
  const [travelSecs, setTravelSecs] = useState(0);
  const goalRef = useRef<HTMLButtonElement>(null);
  const cabRef = useRef<HTMLButtonElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const towerRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{id:number;start:number;step:number;last:number}|null>(null);
  const [manual,setManual]=useState<number|null>(null);
  const [crossing,setCrossing]=useState<'in'|'out'|null>(null);
  const busy = useRef(false);
  const timers = useRef<number[]>([]);
  const task = tasks[ti];
  const done = ti >= tasks.length;
  const [portrait, setPortrait] = useState(window.innerHeight > window.innerWidth * 1.15);
  useEffect(() => {
    const resize = () => setPortrait(window.innerHeight > window.innerWidth * 1.15);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const later = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, ms)); };
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  // куда сейчас нужно ехать
  const goal = !task ? 1 : task.kind === 'deliver' ? task.to : pickedUp ? 1 : task.from;

  const announce = (t: Task, picked: boolean) => {
    if (t.kind === 'deliver') { say('li_want', soundEnabled); playVoice(`d_${t.to}`, soundEnabled); }
    else if (!picked) { say('li_wait', soundEnabled); playVoice(`d_${t.from}`, soundEnabled); }
    else say('li_down', soundEnabled);
  };

  // начало задания
  useEffect(() => {
    if (done) return;
    setPickedUp(false);
    if (task.kind === 'deliver') { setInCabin(task.hero); }
    if (ti === 0) say('li_start', soundEnabled);
    announce(task, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ti, runKey]);

  const startRide=(e:React.PointerEvent<HTMLButtonElement>)=>{
    if(busy.current||drag.current||!e.isPrimary)return;
    const step=e.currentTarget.parentElement!.clientHeight/FLOORS;
    drag.current={id:e.pointerId,start:e.clientY,step,last:floor};
    e.currentTarget.setPointerCapture(e.pointerId);
    setManual(floor);
  };
  const dragRide=(e:React.PointerEvent<HTMLButtonElement>,release=false)=>{
    const d=drag.current;
    if(!d||d.id!==e.pointerId)return;
    const position=Math.max(1,Math.min(FLOORS,floor+(d.start-e.clientY)/d.step));
    const at=Math.round(position);
    if(d.last!==at){
      d.last=at;
      soundEngine.playGamePop(soundEnabled,at+2);
      playVoice('d_'+at,soundEnabled,undefined,'replace');
    }
    if(!release){setManual(position);return}
    drag.current=null;
    setManual(null);
    if(Math.abs(e.clientY-d.start)<7){announce(task,pickedUp);return}
    if(Math.abs(position-goal)<=.78){
      setFloor(goal);setPassing(goal);setTarget(goal);
      arrive(goal);
    }else{
      setShake(x=>x+1);
      announce(task,pickedUp);
    }
  };

  const press = (n: number) => {
    if (done || busy.current || moving || drag.current) return;
    setPressed(n);
    soundEngine.playGamePop(soundEnabled, 3 + n);
    if (n !== goal) {
      setShake((s) => s + 1);
      later(350, () => setPressed(null));
      if (n === floor) return;
      say('li_wrong', soundEnabled); playVoice(`d_${goal}`, soundEnabled);
      return;
    }
    if (n === floor) { arrive(n); return; }
    // поехали: двери закрываются, кабинка едет, этажи считаются вслух
    busy.current = true;
    setDoors(false);
    const dist = Math.abs(n - floor);
    const dir = n > floor ? 1 : -1;
    later(500, () => {
      setMoving(true); setTravelSecs(dist * SEC_PER_FLOOR); setTarget(n);
      for (let k = 1; k <= dist; k++) {
        const f = floor + dir * k;
        later(k * SEC_PER_FLOOR * 1000, () => { setPassing(f); playVoice(`d_${f}`, soundEnabled, undefined, 'replace'); soundEngine.playGamePop(soundEnabled, 2); });
      }
      later(dist * SEC_PER_FLOOR * 1000 + 150, () => { setMoving(false); setFloor(n); arrive(n); });
    });
  };

  const arrive = (n: number) => {
    busy.current = true;
    setDoors(true); setPressed(null);
    soundEngine.playGameReward(soundEnabled);
    const r = towerRef.current?.getBoundingClientRect();
    if (r) sparkleBurst(r.left + r.width * 0.2, r.top + r.height * (1 - (n - 0.5) / FLOORS), 12);
    later(360,()=>setCrossing(task.kind==='deliver'||pickedUp?'out':'in'));
    later(1060,()=>setCrossing(null));
    if (task.kind === 'deliver' || pickedUp) {
      // пассажир выходит в комнату
      later(1060, () => {
        const hero = task.hero;
        if(ti===0) earnSticker(hero.id,'lift');
        setInCabin(null);
        setRooms((rm) => ({ ...rm, [n]: [...(rm[n] ?? []), hero] }));
        say('li_here', soundEnabled);
      });
      later(2400, () => { busy.current = false; setTi((i) => i + 1); });
    } else {
      // «забери»: пассажир входит в кабинку, теперь вниз
      later(1060, () => { setInCabin(task.hero); setPickedUp(true); announce(task, true); busy.current = false; });
    }
  };

  const restart = () => {
    timers.current.forEach((t) => window.clearTimeout(t)); timers.current = [];
    busy.current = false; setTi(0); setPassing(1); setFloor(1); setTarget(1); setRooms({}); setInCabin(null); setDoors(true); setMoving(false); setRunKey((k) => k + 1);
  };

  const hintOn = useStepHint(`${ti}-${pickedUp}-${floor}`, 3500, 9000, !done && !moving && manual===null && !crossing);

  if (done) {
    return (
      <CookScreen stepKey="done" stepIdx={tasks.length} total={tasks.length} done={false} bg="linear-gradient(#E0E7FF, #C7D2FE)">
        <Celebrate hero={character} runKey={runKey} soundEnabled={soundEnabled} onRestart={restart}>
          <div className="flex gap-[1vmin]">{tasks.map((t) => <HeroFace key={t.hero.id} hero={t.hero} emotion="joy" size="min(11vmin, 80px)" />)}</div>
        </Celebrate>
      </CookScreen>
    );
  }

  const TOWER_H = portrait ? 'min(74vh, 150vw)' : 'min(80vh, 120vmin)';
  const TOWER_W = portrait ? 'min(49vw, 380px)' : `calc(${TOWER_H} * 0.73)`;
  const cabFloor = manual ?? (moving ? target : floor);
  const lit = manual===null ? passing : Math.round(manual);
  const destination = goal===1 ? 'Вниз' : task.kind==='pickup'&&!pickedUp ? 'Забрать' : 'Вверх';
  const waiting = task.kind === 'pickup' && !pickedUp ? task : null;

  return (
    <CookScreen stepKey={`t${ti}`} stepIdx={ti} total={tasks.length} done={false}
      bg="linear-gradient(#d5faff88,#fcffe470),url('/assets/princess/bg/map_splash.webp') center / cover">
      <div className="flex items-center justify-center gap-[3vmin] w-full h-full">
        {/* башня */}
        <div ref={towerRef} className="relative shrink-0" style={{ width: TOWER_W, height: TOWER_H }}>
          <div className="absolute left-1/2 -translate-x-1/2 -top-[5%] w-[106%] h-[6%] rounded-t-full"
            style={{ background: 'linear-gradient(#ffa2c9,#ed467a 65%,#bd355d 70%,#ffe8a0 73%,#e79634)' }} />
          <img src="/assets/items/accessories/crown.webp" alt="" className="absolute -top-[9%] left-[41%] w-[18%] h-[10%] object-contain z-10" />
          <div className="absolute inset-0 rounded-b-2xl overflow-hidden shadow-2xl" style={{ background: '#ffde8c', border: 'clamp(3px,.7vmin,8px) solid #ffca64', boxShadow: '0 0 0 3px #be7042,0 1.6vmin 2vmin #572c2680' }}>
            {Array.from({ length: FLOORS }).map((_, i) => {
              const n = i + 1;
              const who = rooms[n] ?? [];
              return (
                <div key={n} className="absolute left-0 right-0 flex" data-floor={n} style={{ bottom: `${(i / FLOORS) * 100}%`, height: `${100 / FLOORS}%`, borderTop: '2px solid #c37b40' }}>
                  <button type="button" aria-label={'Этаж '+n} aria-current={n===goal}
                    className="absolute inset-0 z-[1] rounded-md active:bg-white/30" onClick={()=>press(n)}
                    style={{boxShadow:n===goal?'inset 0 0 0 .45vmin #fff373, inset 0 0 1.5vmin #ffbc31':undefined}}/>
                  {/* номер этажа у шахты */}
                  <div className="w-[13%] flex items-center justify-center font-black text-[#78350F]" style={{ fontSize: 'min(3.6vmin, 26px)', background: lit === n ? '#fff4a8' : n === goal ? '#ff9db7' : 'linear-gradient(90deg,#ffdf94,#fff6cb,#ffcd77)', transition: 'background .3s' }}>{n}</div>
                  {/* шахта */}
                  <div ref={n===goal?dockRef:undefined} className="w-[27%] h-full" style={{ background: 'linear-gradient(90deg,#6a3e61,#b47b8e 14%,#764665 17%,#553350 50%,#764665 83%,#b47b8e 86%,#6a3e61)' }} />
                  {/* комната */}
                  <div className="flex-1 h-full flex items-end justify-around px-[3%] relative" style={{
                    backgroundImage: "url('/assets/cook/rooms.webp')", backgroundSize: '300% 300%',
                    backgroundPosition: `${((9 - n) % 3) * 50}% ${Math.floor((9 - n) / 3) * 50}%`,
                    boxShadow: lit === n ? 'inset 0 0 0 .45vmin #fff594, inset 0 0 1.6vmin #fff' : 'inset 0 3px 6px #7f422333',
                  }}>
                    <div className="flex items-end gap-[3%] h-[86%]">
                      {who.map((h) => <div key={h.id} className="animate-pop-in"><HeroFace hero={h} emotion="joy" size={`calc(${TOWER_H} / ${FLOORS} * 0.78)`} /></div>)}
                      {!crossing && waiting && waiting.from === n && (
                        <div className="relative animate-[bob_1s_ease-in-out_infinite]">
                          <HeroFace hero={waiting.hero} emotion="curious" size={`calc(${TOWER_H} / ${FLOORS} * 0.8)`} />
                          <span className="absolute -top-[30%] -right-[30%] text-[min(4vmin,28px)]">🙋</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            {/* кабинка */}
            {crossing&&<div className="absolute z-[4] pointer-events-none" style={{
              left:'26.5%',bottom:((floor-.5)/FLOORS)*100+'%',translate:'-50% 50%',
              animation:'lift-walk .7s ease-in-out both',animationDirection:crossing==='out'?'normal':'reverse'
            }}><HeroFace hero={task.hero} emotion="joy" size={`min(calc(${TOWER_H} / 9 * .76),calc(${TOWER_W} * .21))`}/></div>}
            <button type="button" ref={cabRef} aria-label="Вести кабинку" className="absolute left-[13%] w-[27%] p-[.5%] z-[2] cursor-grab active:cursor-grabbing touch-none"
              onPointerDown={startRide} onPointerMove={e=>dragRide(e)} onPointerUp={e=>dragRide(e,true)}
              onLostPointerCapture={e=>{if(drag.current?.id===e.pointerId){drag.current=null;setManual(null)}}}
              onClick={e=>{if(!e.detail&&!busy.current)announce(task,pickedUp)}}
              style={{
              height: `${100 / FLOORS}%`, bottom: `${((cabFloor - 1) / FLOORS) * 100}%`,
              transition: manual!==null?'none':`bottom ${moving ? travelSecs : 0.3}s linear`,
            }}>
              <div className="relative w-full h-full rounded-md overflow-hidden" style={{ background: 'linear-gradient(#FDE68A, #F59E0B)', border: '3px solid #B45309', boxShadow: '0 0 12px rgba(250,204,21,.8)' }}>
                {inCabin && !crossing && <div className="absolute inset-0 flex items-center justify-center"><HeroFace hero={inCabin} emotion="curious" className="!border-2" size={`min(calc(${TOWER_H} / 9 * .76),calc(${TOWER_W} * .21))`} /></div>}
                {/* двери */}
                <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#dc3964] via-[#ff98b0] to-[#da4269] border-r-2 border-amber-200 transition-all duration-500" style={{ width: doors ? '0%' : '50%' }} />
                <div className="absolute inset-y-0 right-0 bg-gradient-to-l from-[#dc3964] via-[#ff98b0] to-[#da4269] border-l-2 border-amber-200 transition-all duration-500" style={{ width: doors ? '0%' : '50%' }} />
              </div>
              <GripHorizontal color="white" className="absolute left-1/2 -translate-x-1/2 -bottom-[10%] h-[26%] w-[58%] bg-amber-700 rounded-full pointer-events-none"/>
            </button>
          </div>
        </div>

        {/* пассажир и пульт */}
        <div className="flex flex-col items-center gap-[2.5vmin]">
          <button type="button" aria-label={destination+' — '+goal} onClick={()=>{if(!busy.current)announce(task,pickedUp)}}
            className="flex items-center gap-[1.5vmin] active:scale-95">
            <HeroFace hero={task.hero} emotion={crossing?'joy':'curious'} size="min(13vmin, 96px)" />
            <span className="rounded-[1.5rem] bg-white shadow-lg px-[2vmin] py-[1vmin] flex items-center gap-[1vmin]">
              <span className="rounded-full p-[1vmin] bg-gradient-to-b from-sky-300 to-blue-500 text-white">
                {React.createElement(waiting?Hand:goal===1?ArrowDown:ArrowUp,{size:'5vmin',strokeWidth:3})}
              </span>
              <span className="font-black text-[#7C3AED] leading-none" style={{ fontSize: 'min(12vmin, 88px)' }}>{goal}</span>
            </span>
          </button>
          <div className="flex gap-[.6vmin] rounded-full border-[3px] border-amber-200 bg-[#67405c] px-[1.4vmin] py-[1vmin] shadow-lg">
            {Array.from({ length: FLOORS }, (_, i) => <span key={i} className="rounded-full w-[2.4vmin] h-[2.4vmin]"
              style={{background: lit === i + 1 ? '#fff78a' : '#ab7890', boxShadow: lit === i + 1 ? '0 0 12px #fff675' : 'inset 0 2px 3px #522136'}} />)}
          </div>
          <div key={shake} className={`grid grid-cols-3 gap-[1.6vmin] rounded-[1.6rem] p-[2vmin] shadow-2xl ${shake ? 'animate-[shakeX_.35s]' : ''}`}
            style={{ background: 'linear-gradient(140deg,#91f7ea,#21c4be 50%,#0f98ad)', border: '.7vmin solid #ffe6a3', boxShadow: 'inset 0 .6vmin #ffffff88,0 .8vmin #bb7643,0 1.6vmin 2vmin #74463266' }}>
            {/* как в настоящем лифте: 1 2 3 сверху, дальше по порядку слева направо */}
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <button key={n} type="button" ref={n === goal ? goalRef : undefined} aria-label={String(n)} onClick={() => press(n)}
                className="rounded-full font-black flex items-center justify-center active:scale-90 transition-all"
                style={{
                  width: portrait ? 'min(12vw, 70px)' : 'min(11vmin, 84px)', height: portrait ? 'min(12vw, 70px)' : 'min(11vmin, 84px)',
                  fontSize: portrait ? 'min(7vw, 40px)' : 'min(6.5vmin, 48px)',
                  background: pressed === n || (moving && target === n) ? 'radial-gradient(circle, #FEF9C3, #FACC15)' : 'radial-gradient(ellipse at 42% 15%, #fff, #fff8df 55%, #ffc069)',
                  color: '#864127', boxShadow: pressed === n || (moving && target === n) ? '0 0 16px #FDE047' : 'inset 0 -4px 0 #e69b45, 0 3px 6px #16626d',
                }}>{n}</button>
            ))}
          </div>
        </div>
      </div>
      <button type="button" aria-label="Лифт принцесс" onClick={onRide}
        className="fixed right-[3%] bottom-[3%] bg-amber-100 rounded-full border-4 border-white shadow-xl active:scale-90"
        style={{width:'clamp(58px,13vmin,120px)',aspectRatio:'1'}}>
        <Face id={0}/>
        <img src="/assets/items/accessories/crown.webp" className="absolute -top-[22%] left-[28%] w-[44%]" alt=""/>
      </button>
      {waiting?<GestureHint show={hintOn} kind="drag" from={cabRef} target={dockRef}/>:
        <GestureHint show={hintOn} kind="tap" target={goalRef}/>}
    </CookScreen>
  );
};
