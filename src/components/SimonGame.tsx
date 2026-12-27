import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCw, Music, Play, Trash2, Ear, Hand, Star, Repeat2, Piano, Volume2 } from 'lucide-react';
import { CHARACTERS } from '../data/characters';
import { soundEngine } from '../utils/soundEngine';
import { RoundReplayOverlay } from './MiniGameShell';
import { emotionUrl } from '../data/emotionAssets';
import './SimonGame.css';

/**
 * «Повтори за героями»: 4 больших кнопки-героя, у каждой свой цвет и своя нота.
 * Герои «поют» цепочку — ребёнок повторяет. Ошибки не наказываются: цепочка
 * просто звучит ещё раз.
 */

interface Pad {
  hero: string;
  color: string;
  dark: string;
  freq: number;
  wave: OscillatorType;
}

// Пентатоника: звучит красиво при любом порядке нажатий
const PADS: Pad[] = [
  { hero: 'bunny', color: '#FF8FC7', dark: '#DB2777', freq: 659.25, wave: 'triangle' },
  { hero: 'frog', color: '#4ADE80', dark: '#15803D', freq: 523.25, wave: 'sine' },
  { hero: 'bear', color: '#60A5FA', dark: '#1D4ED8', freq: 392.0, wave: 'triangle' },
  { hero: 'cat', color: '#FBBF24', dark: '#B45309', freq: 880.0, wave: 'sine' },
];

const CHAIN_MAX = 6;
const STEP_MS = 650;

interface SimonGameProps {
  soundEnabled: boolean;
}


const NOTES = 8;
type Phase = 'show' | 'input' | 'success' | 'retry' | 'win' | 'free' | 'listen';

export const SimonGame: React.FC<SimonGameProps> = ({ soundEnabled }) => {
  const [seq, setSeq] = useState<number[]>([]);
  const [song, setSong] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>('show');
  const [index, setIndex] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const [hint, setHint] = useState(false);
  const enabled = useRef(soundEnabled);
  enabled.current = soundEnabled;
  const timers = useRef<number[]>([]);
  const lightTimer = useRef<number | undefined>(undefined);
  const finger = useRef<{id:number; pad:number} | null>(null);
  const free = phase === 'free' || phase === 'listen';
  const notes = free ? song : seq;

  const reset = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    clearTimeout(lightTimer.current);
    finger.current = null;
    setLit(null);
    setIndex(0);
    setHint(false);
  }, []);

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const sing = useCallback((i: number) => {
    const pad = PADS[i];
    soundEngine.playNote(enabled.current, pad.freq, .45, pad.wave);
    clearTimeout(lightTimer.current);
    setLit(i);
    lightTimer.current = window.setTimeout(() => setLit(null), 365);
  }, []);

  const play = useCallback((chain: number[], custom = false) => {
    reset();
    setPhase(custom ? 'listen' : 'show');
    const step = custom ? 480 : STEP_MS;
    chain.forEach((pad, i) => later(() => {
      setIndex(i);
      sing(pad);
    }, 420 + i * step));
    later(() => {
      setLit(null);
      setIndex(0);
      setPhase(custom ? 'free' : 'input');
    }, 420 + chain.length * step);
  }, [reset, sing]);

  const start = useCallback(() => {
    const first = [Math.floor(Math.random() * PADS.length)];
    setSeq(first);
    play(first);
  }, [play]);

  useEffect(() => {
    start();
    return reset;
  }, [start, reset]);

  useEffect(() => {
    if (phase !== 'input') return;
    const id = window.setTimeout(() => setHint(true), 3600);
    return () => clearTimeout(id);
  }, [phase, index]);

  function press(i: number) {
    if (phase === 'free') {
      sing(i);
      setSong(old => [...old, i].slice(-NOTES));
      return;
    }
    if (phase !== 'input') return;
    sing(i);
    setHint(false);
    if (seq[index] !== i) {
      setPhase('retry');
      later(() => play(seq), 680);
      return;
    }
    setIndex(index + 1);
    if (index + 1 < seq.length) return;
    setPhase('success');
    finger.current = null;
    later(() => soundEngine.playGameOk(enabled.current, seq.length), 360);
    later(() => {
      if (seq.length === CHAIN_MAX) return setPhase('win');
      const next = [...seq, Math.floor(Math.random() * PADS.length)];
      setSeq(next);
      play(next);
    }, 1000);
  }

  const showing = phase === 'show' || phase === 'listen';
  const celebrating = phase === 'success' || phase === 'win';
  return (
    <div className="concert" data-phase={phase}>
      <div className="concert-tools">
        <button aria-label={free ? 'Повтори за героями' : 'Своя мелодия'}
          onClick={() => {
            if (free) play(seq);
            else { reset(); setPhase('free'); }
          }}>{free ? <Repeat2/> : <Piano/>}</button>
        <div className="concert-signal" aria-live="polite">
          {showing ? <Ear aria-label="Слушай"/> : celebrating ? <Star fill="gold" aria-label="Получилось"/> :
            free ? <Music aria-label="Играй"/> : phase === 'retry' ? <Repeat2 aria-label="Ещё раз"/> : <Hand aria-label="Твой ход"/>}
        </div>
        <button aria-label={free ? 'Прослушать мелодию' : 'Повторить подсказку'}
          disabled={!notes.length || showing || celebrating}
          onClick={() => play(notes, free)}>{free ? <Play fill="white"/> : <Volume2/>}</button>
        <button aria-label={free ? 'Стереть мелодию' : 'Начать заново'}
          onClick={() => {
            if (!free) return start();
            reset(); setSong([]); setPhase('free');
          }}>{free ? <Trash2/> : <RotateCw/>}</button>
      </div>
      <div className="concert-line">
        {Array.from({ length: free ? NOTES : CHAIN_MAX }, (_, i) => {
          const pad = PADS[notes[i]];
          const reveal = pad && (free || celebrating || (phase === 'input' && i < index) || (showing && (i < index || (index === i && lit !== null))));
          return <span key={i} className={pad ? 'filled' : ''}
            data-current={i === index && (showing || phase === 'input')}>
            {reveal ? <img alt="" src={emotionUrl(pad.hero,'joy')}/> : <Star fill="currentColor"/>}
          </span>;
        })}
      </div>
      <div className="concert-grid"
        onPointerMove={e => {
          const touch = finger.current;
          if (!touch || touch.id !== e.pointerId) return;
          const el = document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-pad]');
          if (!el || !e.currentTarget.contains(el)) { touch.pad = -1; return; }
          const i = Number(el.dataset.pad);
          if (touch.pad !== i) {
            touch.pad = i;
            press(i);
          }
        }}
        onLostPointerCapture={e => { if (finger.current?.id === e.pointerId) finger.current = null; }}>
        {PADS.map((pad,i) => {
          const on = lit === i;
          const guide = phase === 'input' && (seq.length <= 2 || hint) && seq[index] === i;
          const emotion = celebrating ? 'laugh' : on ? 'joy' : phase === 'retry' ? 'surprised' : 'curious';
          return <button key={pad.hero} data-pad={i} data-lit={on} data-guide={guide}
            aria-label={CHARACTERS.find(c => c.id === pad.hero)?.name}
            style={{'--tint':pad.color,'--shade':pad.dark} as React.CSSProperties}
            onPointerDown={e => {
              if (!e.isPrimary || e.button !== 0 || (phase !== 'input' && phase !== 'free')) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              finger.current = {id:e.pointerId,pad:i};
              press(i);
            }}
            onClick={e => { if (e.detail === 0) press(i); }}>
            <img src={emotionUrl(pad.hero,emotion)} draggable={false} alt=""/>
            <span>{guide ? <Hand/> : <Music/>}</span>
            {(on || celebrating) && <Music className="concert-float"/>}
          </button>;
        })}
      </div>
      <RoundReplayOverlay open={phase === 'win'} soundEnabled={soundEnabled} onReplay={start}/>
    </div>
  );
};
