import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Music2, Play, Square, Trash2 } from 'lucide-react';
import { award } from '../home/collection';
import { BARS, Note, rememberSong } from '../utils/paradeSong';
import { passengerContext, PrincessDoll, readOutfits } from './PrincessDoll';
import { CHARACTERS, CharacterItem } from '../data/characters';
import { hasReactionAnim, reactionAnimUrl } from '../data/reactionAssets';
import { soundEngine } from '../utils/soundEngine';
import { playVoice } from '../utils/voice';
import { CookScreen, GestureHint, useStepHint } from './CookKit';
import { HeroFace, shuffle } from './PlayKit';
import './MusicGame.css';

// Short original phrases, from a six-tap warm-up to a trip across the rainbow.
const tunes = [
  [2, 4, 3, 2, 4, 0],
  [5, 3, 4, 2, 1, 3, 1, 0],
  [0, 2, 5, 4, 7, 6, 4, 5, 2, 0],
];
const solfege = ['До', 'Ре', 'Ми', 'Фа', 'Соль', 'Ля', 'Си', 'Верхнее до'];
const drums = [
  ['hat', 'Тарелочка', '#ffbc21'], ['tambourine', 'Бубен', '#d071ff'], ['cymbal', 'Тарелка', '#ff9629'],
  ['snare', 'Малый барабан', '#ff447c'], ['kick', 'Большой барабан', '#478ffc'], ['tom', 'Том', '#1eceab'],
] as const;
type Instrument = 'xylo' | 'drums';
const star = '/assets/items/accessories/star_sticker.webp';

export function MusicGame({ character, soundEnabled }: {character: CharacterItem; soundEnabled: boolean}) {
  const passenger = React.useContext(passengerContext);
  const [outfits] = useState(readOutfits);
  const band = useMemo(() => {
    const [a, b] = shuffle(CHARACTERS.filter(c => c.id !== character.id));
    return [a, character, b];
  }, [character]);
  const [inst, setInst] = useState<Instrument>('xylo');
  const [takes, setTakes] = useState<Record<Instrument,Note[]>>({xylo:[],drums:[]});
  const [playing, setPlaying] = useState<number | null>(null);
  const [lesson, setLesson] = useState(0);
  const [step, setStep] = useState<number | null>(null);
  const [beat, setBeat] = useState<{bar:number; id:number} | null>(null);
  const [dancing, setDancing] = useState(false);
  const [won, setWon] = useState(false);
  const firstRef = useRef<HTMLButtonElement>(null);
  const fingers = useRef(new Map<number, number>());
  const last = useRef(0);
  const sequence = useRef(0);
  const timers = useRef<{[key:string]:number}>({});
  const xylo = inst === 'xylo';
  const tune = tunes[lesson];
  const target = step === null ? null : tune[step];
  const recording = takes[inst];
  const hint = useStepHint(inst + '-' + step, 3100, 6800, playing === null && (step !== null || !recording.length));

  function later(name: string, ms: number, fn: () => void) {
    clearTimeout(timers.current[name]);
    timers.current[name] = window.setTimeout(fn, ms);
  }
  function record(notes: Note[], append = false) {
    setTakes(t => ({...t, [inst]: append ? [...t[inst], ...notes].slice(-24) : notes}));
  }
  useEffect(() => {
    if (takes.xylo.length >= 3) rememberSong(takes.xylo);
  }, [takes.xylo]);
  function stop() {
    clearTimeout(timers.current.replay);
    clearTimeout(timers.current.praise);
    setPlaying(null);
    setWon(false);
  }

  useEffect(() => {
    playVoice('mu_start', soundEnabled);
    const hide = () => { if (document.hidden) { fingers.current.clear(); stop(); } };
    document.addEventListener('visibilitychange', hide);
    return () => {
      Object.values(timers.current).forEach(clearTimeout);
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);

  function sound(bar: number, delay = 0) {
    if (xylo) soundEngine.playXylo(soundEnabled, BARS[bar].f, delay);
    else soundEngine.playDrum(soundEnabled, drums[bar][0]);
    setBeat({bar, id: ++sequence.current});
    setDancing(true);
    later('beat', 240, () => setBeat(null));
    later('dance', 1500, () => setDancing(false));
  }

  // Play a snapshot without recording the playback or advancing a lesson.
  function replay() {
    stop();
    if (playing !== null || !recording.length) return;
    function play(i: number) {
      setPlaying(i);
      sound(recording[i].bar);
      const next = recording[i + 1];
      later('replay', next?.delay ?? 620, () => next ? play(i + 1) : setPlaying(null));
    }
    play(0);
  }

  function strike(bar: number, previous = -1) {
    stop();
    if (target !== null && target !== bar) { sound(bar); return; }
    const now = performance.now();
    const elapsed = now - last.current;
    last.current = now;
    // A fast glide can cross several bars between two browser events.
    const from = xylo && step === null && previous >= 0 ? previous + Math.sign(bar - previous) : bar;
    const count = Math.abs(bar - from) + 1;
    const delay = Math.min(850, Math.max(75, Math.round(elapsed / count)));
    const run = Array.from({length:count}, (_, i) => ({bar:from + Math.sign(bar - from) * i, delay}));
    run.forEach((note,i) => sound(note.bar, i * .018));
    if (step === null) {
      record(run, true);
    } else if (step + 1 < tune.length) {
      setStep(step + 1);
    } else {
      const notes = tune.map((bar, i) => ({bar, delay: i % 3 === 0 ? 445 : 310}));
      record(notes);
      setStep(null);
      setLesson((lesson + 1) % tunes.length);
      setWon(true);
      later('won', 2400, () => setWon(false));
      later('praise', 390, () => playVoice('mu_song_done', soundEnabled));
      soundEngine.playGameReward(soundEnabled);
      award('music');
    }
  }

  function choose(next: Instrument, guided = false) {
    stop();
    setInst(next);
    setBeat(null);
    setStep(guided ? 0 : null);
    soundEngine.playGamePop(soundEnabled, 6);
    if (guided || next === 'drums') playVoice(guided ? 'mu_song' : 'mu_drums', soundEnabled, undefined, 'replace');
  }

  // Capture on the board, not the original key, so a finger can glide between
  // instruments, leave the board and come back. Each finger has its own last key.
  function slide(e: React.PointerEvent<HTMLDivElement>) {
    const {pointerId,clientX,clientY} = e;
    if (!fingers.current.has(pointerId)) return;
    const key = document.elementFromPoint(clientX,clientY)?.closest<HTMLElement>('[data-bar]');
    if (!key || !e.currentTarget.contains(key)) return;
    const bar = Number(key.dataset.bar);
    const previous = fingers.current.get(pointerId);
    if (previous === bar) return;
    fingers.current.set(pointerId, bar);
    strike(bar, previous);
  }

  const dots = step !== null ? tune : recording.map(n => n.bar);
  return <CookScreen stepKey="music" stepIdx={0} total={0} bg="#4d267b">
    <div className="recital" data-royal={passenger !== null} data-dancing={dancing}>
      <section className="recital-stage" aria-label="Сцена">
        {band.map((h, i) => {
          const anim = dancing && hasReactionAnim(h.id, 'dance');
          const size = i === 1 ? 'var(--lead)' : 'calc(var(--lead)*.79)';
          const id = ((passenger ?? 0) + [1,0,2][i]) % outfits.length;
          return <div key={h.id} className="recital-artist" style={{animationDelay:i * -.21+'s'}}>
            {passenger !== null
              ? <div style={{height:size, aspectRatio:'2/3'}}><PrincessDoll id={id} outfit={outfits[id]}/></div>
              : anim ? <img src={reactionAnimUrl(h.id,'dance')} alt="" style={{width:size,height:size,background:h.accentBg}}/>
              : <HeroFace hero={h} emotion={dancing ? 'joy' : 'curious'} size={size}/>}
            {dancing && <Music2 className="recital-note"/>}
          </div>;
        })}
        {won && <div className="recital-bravo">{[0,1,2].map(i => <img alt="" key={i} src={star}/>)}</div>}
      </section>
      <div className="recital-tools">
        <button aria-label="Ксилофон" aria-pressed={xylo && step === null} onClick={() => choose('xylo')}>
          <span>{BARS.slice(0,5).map((b,i) => <i key={i} style={{height:100-11*i+'%',background:b.c}}/>)}</span>
        </button>
        <button aria-label="Барабаны" aria-pressed={!xylo} onClick={() => choose('drums')}>
          <img alt="" src="/assets/items/accessories/drum.webp"/>
        </button>
        <button aria-label="Песенка" aria-pressed={step !== null} onClick={() => choose('xylo',step === null)}>
          <img alt="" src={star}/>
        </button>
        <button className="recital-play" aria-label={playing === null ? 'Послушать' : 'Остановить'}
          onClick={replay} disabled={!recording.length || step !== null}>
          {playing === null ? <Play fill="white"/> : <Square fill="white"/>}
        </button>
        <button aria-label="Начать заново" onClick={() => { stop(); record([]); setBeat(null); setDancing(false); setStep(step === null ? null : 0); soundEngine.playEraseSwoosh(soundEnabled); }}
          disabled={step === null && !recording.length}><Trash2/></button>
      </div>
      <div className="recital-score" aria-hidden="true">
        {dots.map((bar,i) => <i key={i} data-active={i === (step ?? playing)} data-wait={step !== null && i > step}
          style={{background:xylo ? BARS[bar].c : drums[bar][2]}}/>)}
      </div>
      <div className={'recital-board '+(xylo?'recital-xylo':'recital-drums')}
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId);
          fingers.current.set(e.pointerId,-1);
          slide(e);
        }}
        onPointerMove={slide}
        onLostPointerCapture={e => fingers.current.delete(e.pointerId)}
        onPointerCancel={e => fingers.current.delete(e.pointerId)}
        onPointerUp={e => fingers.current.delete(e.pointerId)}>
        {Array.from({length:xylo ? BARS.length : drums.length}, (_, i) =>
          <button key={i} ref={i === (target ?? 0) ? firstRef : undefined} aria-label={xylo ? solfege[i] : drums[i][1]}
            data-bar={i} data-next={target === i} data-lit={beat?.bar === i}
            onClick={e => { if (e.detail === 0) strike(i); }}
            style={{'--paint':xylo ? BARS[i].c : drums[i][2],height:xylo ? 100 - i * 5 + '%' : undefined} as React.CSSProperties}>
            {xylo ? <><i/><i/></> : <span/>}
            {target === i && <img alt="" src={star}/>}
            {beat?.bar === i && <Music2 key={beat.id}/>}
          </button>)}
      </div>
    </div>
    <GestureHint show={hint} kind="tap" target={firstRef}/>
  </CookScreen>;
}
