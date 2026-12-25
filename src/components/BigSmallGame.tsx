import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { MiniGameAssetItem, STICKER_SETS } from '../data/miniGamesData';
import { soundEngine } from '../utils/soundEngine';
import { RoundReplayOverlay } from './MiniGameShell';
import { playVoice, whenVoiceIdle } from '../utils/voice';

import { CharacterItem } from '../data/characters';
import { emotionUrl, hasEmotion } from '../data/emotionAssets';
import './BigSmallGame.css';

type Size = 'big' | 'small';
type Drag = { id: number; size: Size; x: number; y: number; dx: number; dy: number; moved: boolean };

function shuffle<T>(list: T[]) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function buildRounds() {
  const asks = shuffle<Size>(['big','small','big','small','big','small']);
  const items = [STICKER_SETS.food, STICKER_SETS.animals, STICKER_SETS.objects]
    .flatMap(pool => shuffle(pool.filter(item => item.src)).slice(0, 2));
  return shuffle(items).map((item: MiniGameAssetItem, i) => ({
    item, ask: asks[i], bigLeft: Math.random() < .5,
  }));
}

export function BigSmallGame({ hero, soundEnabled }: { hero: CharacterItem; soundEnabled: boolean }) {
  const [rounds, setRounds] = useState(buildRounds);
  const [idx, setIdx] = useState(0);
  const [won, setWon] = useState(false);
  const [retry, setRetry] = useState(false);
  const [done, setDone] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const target = useRef<HTMLButtonElement>(null);
  const { item, ask, bigLeft } = rounds[idx];
  const sizes: Size[] = bigLeft ? ['big','small'] : ['small','big'];
  const speak = useCallback(() => playVoice(ask === 'big' ? 'big_1' : 'small_1', soundEnabled, undefined, 'replace'), [ask, soundEnabled]);

  useEffect(() => {
    if (won || done) return;
    const timer = window.setTimeout(speak, 350);
    return () => clearTimeout(timer);
  }, [rounds, idx, speak, won, done]);

  useEffect(() => {
    if (!won || done) return;
    let active = true;
    const timer = window.setTimeout(() => whenVoiceIdle(() => {
      if (!active) return;
      if (idx + 1 === rounds.length) setDone(true);
      else {
        setIdx(idx + 1);
        setWon(false);
      }
    }), 1100);
    return () => { active = false; clearTimeout(timer); };
  }, [idx, won, done, rounds]);

  function restart() {
    setDrag(null);
    setWon(false);
    setRetry(false);
    setDone(false);
    setIdx(0);
    setRounds(buildRounds());
  }

  function pick(size: Size) {
    if (won || done) return;
    if (size === ask) {
      setWon(true);
      setRetry(false);
      soundEngine.playGameOk(soundEnabled, idx);
    } else {
      setRetry(true);
      soundEngine.playGamePop(soundEnabled, 0);
      speak();
    }
  }

  const emotion = won ? 'laugh' : drag || retry ? 'surprised' : 'curious';
  return (
    <div className="size-play">
      <div className="size-album">
        {rounds.map(({item}, i) => (
          <span key={i}>{(i < idx || (i === idx && won)) &&
            <img src={item.src} alt={item.label} draggable={false}/>}</span>
        ))}
      </div>
      <button className="size-reset" aria-label="Начать заново" onClick={restart}><RotateCw/></button>
      <button ref={target} className={'size-host' + (drag?.moved ? ' waiting' : '')}
        aria-label="Повторить вопрос" disabled={won} onClick={speak}>
        <img key={emotion} className="size-face" alt="" draggable={false}
          src={hasEmotion(hero.id, emotion) ? emotionUrl(hero.id, emotion) : hero.imageSrc}/>
        <span className="size-wish" key={idx}>
          {(['small','big'] as Size[]).map(size =>
            <img key={size} alt="" draggable={false} src={item.src} className={size}
              style={{opacity: size === ask ? 1 : .18}}/>)}
        </span>
      </button>
      <div className="size-shelf" key={idx}>
        {sizes.map(size => {
          const moving = drag?.size === size && drag.moved;
          const right = ask === size;
          return <button key={size} aria-label={size === 'big' ? 'Большой' : 'Маленький'}
            disabled={won} className={size + (moving ? ' moving' : '') + (won && right ? ' collected' : '') + (retry && right ? ' hint' : '')}
            onPointerDown={e => {
              if (!e.isPrimary || e.button !== 0 || drag) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setDrag({id:e.pointerId, size, x:e.clientX, y:e.clientY, dx:0, dy:0, moved:false});
            }}
            onPointerMove={e => {
              if (drag?.id !== e.pointerId) return;
              const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
              setDrag({...drag, dx, dy, moved:drag.moved || Math.hypot(dx,dy) > 12});
            }}
            onLostPointerCapture={e => { if (drag?.id === e.pointerId) setDrag(null); }}
            onPointerUp={e => {
              if (drag?.id !== e.pointerId) return;
              setDrag(null);
              const box = target.current!.getBoundingClientRect();
              if ((!drag.moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y) <= 12) ||
                (e.clientY <= box.bottom + 24 && e.clientY >= box.top - 36 &&
                  e.clientX >= box.left - 36 && e.clientX <= box.right + 36)) pick(size);
            }}
            onClick={e => { if (e.detail === 0) pick(size); }}>
            <img alt="" draggable={false} src={item.src}
              style={moving ? {transform:'translate('+drag.dx+'px,'+drag.dy+'px) scale(.85)'} : undefined}/>
          </button>;
        })}
      </div>
      <RoundReplayOverlay open={done} soundEnabled={soundEnabled} onReplay={restart}/>
    </div>
  );
}
