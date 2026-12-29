import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCw, Smile, Users, Hand } from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';
import { RoundReplayOverlay } from './MiniGameShell';
import { playVoice, whenVoiceIdle } from '../utils/voice';
import { hasReactionAnim, reactionAnimUrl } from '../data/reactionAssets';

/** Какие видео-реакции похожи на лицо-эмоцию — после верного ответа герой «оживает» */
const EMOTION_ANIMS: Record<string, string[]> = {
  joy: ['dance', 'partypop', 'heli', 'singer', 'wave', 'headbang', 'superhero'],
  laugh: ['raspberry', 'heli', 'jumpspin', 'dizzy', 'headbang', 'dance'],
  sad: [],
  surprised: ['mindblown', 'bigeyes', 'sneeze', 'hiccup', 'shrink', 'magic', 'burp'],
  scared: ['iceblock', 'cold', 'hiccup', 'shrink', 'mindblown'],
  angry: ['stomp', 'hot', 'raspberry', 'blow'],
  sleepy: ['snorebubble', 'sleepy', 'fullbelly'],
  curious: ['bigeyes', 'magic', 'dizzy', 'blow'],
  proud: ['flex', 'superhero', 'partypop', 'dance'],
  shy: ['kiss', 'peekaboo', 'hiccup'],
};
const pickAnimFor = (hero: string, emotion: string): string | null => {
  const pref = (EMOTION_ANIMS[emotion] ?? []).filter((a) => hasReactionAnim(hero, a));
  return pref.length ? pref[Math.floor(Math.random() * pref.length)] : null;
};

/**
 * «Какое у героя лицо?»: показываем героя с эмоцией, ребёнок выбирает такой же
 * смайлик из трёх. Без слов.
 */

import './EmotionsGame.css';
import { EMOTION_HEROES, HERO_EMOTIONS, emotionUrl } from '../data/emotionAssets';

const EMOTIONS: Array<{ id: string; emoji: string; bg: string }> = [
  { id: 'joy', emoji: '😊', bg: '#FFE27A' },
  { id: 'laugh', emoji: '😂', bg: '#FFD0A3' },
  { id: 'sad', emoji: '😢', bg: '#BFDBFE' },
  { id: 'surprised', emoji: '😮', bg: '#E9D5FF' },
  { id: 'scared', emoji: '😨', bg: '#C7D2FE' },
  { id: 'angry', emoji: '😠', bg: '#FCA5A5' },
  { id: 'sleepy', emoji: '😴', bg: '#CBD5E1' },
  { id: 'curious', emoji: '🤔', bg: '#BBF7D0' },
  { id: 'proud', emoji: '😎', bg: '#FDE68A' },
  { id: 'shy', emoji: '😳', bg: '#FBCFE8' },
];

const names:Record<string,string>={
  joy:'Радость',laugh:'Смех',sad:'Грусть',surprised:'Удивление',scared:'Страх',
  angry:'Злость',sleepy:'Сонливость',curious:'Любопытство',proud:'Гордость',shy:'Смущение'
};
const ROUNDS = 6;

interface Round {
  friend: string;
  hero: string;
  emotion: string;
  options: string[];
}

const pickRandom = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

function buildRounds(): Round[] {
  const allIds = EMOTIONS.map((e) => e.id);
  // Случайные пары «герой/эмоция» из всех ~190 лиц
  const pairs = EMOTION_HEROES.flatMap((h) => HERO_EMOTIONS[h].map((e) => `${h}/${e}`));
  const usedHeroes: string[] = [];
  const usedEmotions: string[] = [];
  return Array.from({ length: ROUNDS }, () => {
    // в одной игре стараемся не повторять ни героя, ни эмоцию
    const avoid = pairs.filter((p) => {
      const [h, e] = p.split('/');
      return usedHeroes.includes(h) || usedEmotions.includes(e);
    });
    const ok = pairs.filter((p) => !avoid.includes(p));
    const pair = pickRandom(ok.length ? ok : pairs);
    const [hero, emotion] = pair.split('/');
    usedHeroes.push(hero);
    usedEmotions.push(emotion);
    const friend = pickRandom(EMOTION_HEROES.filter(h=>h!==hero && HERO_EMOTIONS[h].includes(emotion))) ?? hero;
    // Keep easily confused expressions out of the same question.
    const groups = [['joy','laugh','proud'],['curious','surprised','scared'],['sad','shy','sleepy']];
    const similar = groups.find(group=>group.includes(emotion)) ?? [];
    const others = allIds.filter(id=>HERO_EMOTIONS[friend].includes(id) && !similar.includes(id))
      .filter((id) => id !== emotion)
      .sort(() => Math.random() - 0.5)
      .slice(0, 2);
    return { friend, hero, emotion, options: [emotion, ...others].sort(() => Math.random() - 0.5) };
  });
}

interface EmotionsGameProps {
  soundEnabled: boolean;
}

export const EmotionsGame: React.FC<EmotionsGameProps> = ({ soundEnabled }) => {
  const [rounds, setRounds] = useState<Round[]>(() => buildRounds());
  const [idx, setIdx] = useState(0);
  const [won, setWon] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [mimic, setMimic] = useState(false);
  const [wonAnim, setWonAnim] = useState<string | null>(null);
  const [faces,setFaces] = useState(true);
  const [guide,setGuide] = useState(false);
  const [drag,setDrag] = useState<{id:string;x:number;y:number;over:boolean}|null>(null);
  const grip = useRef<{pointer:number;x:number;y:number}|null>(null);
  const target = useRef<HTMLDivElement>(null);
  const generation = useRef(0);
  const timers = useRef<number[]>([]);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  useEffect(() => () => {
    generation.current++;
    timers.current.forEach(clearTimeout);
  }, []);

  const restart = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    generation.current++;
    grip.current=null;
    setDrag(null);setGuide(false);setMimic(false);
    setRounds(buildRounds());
    setIdx(0);
    setWon(false); setWonAnim(null);
    setWrong(null);
    setDone(false);
  }, []);

  const round = rounds[idx];

  // новый раунд: помощник спрашивает, какое у героя лицо
  useEffect(() => {
    if (!round || done || won) return;
    const asks = ['emotion_1', 'em_ask_2', 'em_ask_3'];
    const t = window.setTimeout(() => playVoice(asks[Math.floor(Math.random() * asks.length)], soundEnabled), 500);
    const help=window.setTimeout(()=>setGuide(true),6500);
    return () => {window.clearTimeout(t);window.clearTimeout(help)};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, done, won, rounds]);

  if (!round) return null;

  const choose = (id: string) => {
    if (won || done) return;
    if (id === round.emotion) {
      const current=generation.current;
      const afterSpeech=(fn:()=>void)=>whenVoiceIdle(()=>{if(generation.current===current)fn()});
      setGuide(false);setWrong(null);
      setWon(true);
      setWonAnim(pickAnimFor(round.hero, round.emotion));
      soundEngine.playGameOk(soundEnabled, idx);
      const goNext = () => {
        if (idx + 1 >= ROUNDS) setDone(true);
        else { setIdx(idx + 1); setWon(false); setMimic(false); setWonAnim(null); }
      };
      // смешная реплика про эмоцию, иногда — «А ты так можешь? Покажи такую же!»
      playVoice(`em_${round.emotion}`, soundEnabled, undefined, 'replace');
      if (Math.random() < 0.5) {
        playVoice(`em_try_${1 + Math.floor(Math.random() * 4)}`, soundEnabled);
        afterSpeech(() => {
          setMimic(true);
          later(() => {
            playVoice(`em_great_${1 + Math.floor(Math.random() * 3)}`, soundEnabled);
            afterSpeech(() => later(goNext, 400));
          }, 3200);
        });
      } else {
        afterSpeech(() => later(goNext, 950));
      }
    } else {
      setGuide(true);setWrong(id);
      soundEngine.playGamePop(soundEnabled, 0);
      later(() => setWrong(null), 500);
    }
  };

  const inside = (x:number,y:number) => {
    const r=target.current?.getBoundingClientRect();
    return !!r && x>=r.left-24 && x<=r.right+24 && y>=r.top-24 && y<=r.bottom+24;
  };
  const cancel=()=>{grip.current=null;setDrag(null)};
  const portrait=emotionUrl(round.hero,round.emotion);
  const icon=(id:string)=>EMOTIONS.find(e=>e.id===id)!.emoji;
  const picture=(id:string)=>faces
    ? <img src={emotionUrl(round.friend,id)} alt="" draggable={false}
        onError={()=>setFaces(false)}/>
    : icon(id);

  return (
    <div className="emotion-stage" data-round={idx} data-won={won}>
      <div className="emotion-bar">
        <button aria-label={faces?'Смайлики':'Лица друзей'} disabled={!!drag||won}
          onClick={()=>{cancel();setFaces(!faces)}}>{faces?<Smile/>:<Users/>}</button>
        <div className="emotion-album">
          {rounds.map((r,i)=><span key={i}>{(i<idx || (i===idx&&won)) &&
            <img src={emotionUrl(r.hero,r.emotion)} alt="" draggable={false}/>}</span>)}
        </div>
        <button aria-label="Начать заново" onClick={restart}><RotateCw/></button>
      </div>
      <div className="emotion-mirror" ref={target} data-over={drag?.over}>
        <img key={idx} alt="" draggable={false}
          src={won && wonAnim && !mimic ? reactionAnimUrl(round.hero,wonAnim) : portrait}
          onError={()=>setWonAnim(null)}/>
        {mimic && <span>{icon(round.emotion)}</span>}
      </div>
      <div className="emotion-options" key={idx}>
        {round.options.map(id=>{
          const right=id===round.emotion;
          return <button key={id} disabled={won} aria-label={names[id]} data-emotion={id}
            data-right={won&&right} data-wrong={wrong===id}
            onPointerDown={e=>{
              if(!e.isPrimary||e.button!==0||grip.current)return;
              e.currentTarget.setPointerCapture(e.pointerId);
              grip.current={pointer:e.pointerId,x:e.clientX,y:e.clientY};
            }}
            onPointerMove={e=>{
              const g=grip.current;
              if(!g||g.pointer!==e.pointerId||Math.hypot(e.clientX-g.x,e.clientY-g.y)<10)return;
              setDrag({id,x:e.clientX,y:e.clientY,over:inside(e.clientX,e.clientY)});
            }}
            onPointerUp={e=>{
              const g=grip.current;
              if(!g||g.pointer!==e.pointerId)return;
              cancel();
              if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<14||inside(e.clientX,e.clientY))choose(id);
            }}
            onLostPointerCapture={e=>{if(grip.current?.pointer===e.pointerId)cancel()}}
            onClick={e=>{if(!e.detail)choose(id)}}>
            {picture(id)}
            {guide && right && !drag && <Hand fill="#ffcc89"/>}
          </button>
        })}
      </div>
      {drag&&<div className="emotion-carry" style={{left:drag.x,top:drag.y}}>{picture(drag.id)}</div>}
      <RoundReplayOverlay open={done} soundEnabled={soundEnabled} onReplay={restart}/>
    </div>
  );
};
