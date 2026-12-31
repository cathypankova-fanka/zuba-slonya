import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Crown, Dices, Images, Play, RotateCw, Users, X } from 'lucide-react';
import confetti from 'canvas-confetti';
import type { CharacterItem } from '../data/characters';
import { emotionUrl, hasEmotion } from '../data/emotionAssets';
import { hasReactionAnim, reactionAnimUrl } from '../data/reactionAssets';
import { recordGameMistake, recordRoundComplete } from '../data/miniGamesData';
import { counts, portraits, puzzleBook, puzzlePages, savePuzzle, scenes, type Picture } from '../data/puzzles';
import { useGift } from '../home/collection';
import { soundEngine as sound } from '../utils/soundEngine';
import { playVoice, sayRandom } from '../utils/voice';
import { earnSticker, hasSticker, wishes } from '../utils/wishes';
import { GestureHint, sparkleBurst, useStepHint } from './CookKit';
import { cutPuzzle, side, type Piece } from './jigsaw';
import './PuzzleGame.css';

const star = '/assets/design/ui/star.webp';
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const percent = (n: number) => (n / side * 100) + '%';
const portrait = (hero: CharacterItem) => portraits.find(pic => pic.hero?.id === hero.id)!;
function nextScene(except?: Picture) {
  const options = scenes.filter(p => p !== except);
  const unseen = options.filter(p => !puzzleBook().album.includes(p.page));
  // Start with close-ups of the friends and princesses.
  const pool = unseen.length ? unseen : options;
  return [6, 19, 64, 8, 52, 28].map(n => scenes[n-1]).find(p => unseen.includes(p))
    ?? pool[Math.floor(Math.random()*pool.length)];
}

function Tile({piece, pic, loose}: {piece: Piece; pic: Picture; loose?: boolean}) {
  const clip = useId();
  return <svg viewBox={loose ? piece.trayView : piece.view} aria-hidden="true">
    <defs>
      <clipPath id={clip}><path d={piece.path}/></clipPath>
      <clipPath id={clip+'-frame'}><rect width={side} height={side} rx={side*.06}/></clipPath>
    </defs>
    <g clipPath={'url(#'+clip+'-frame)'}>
      <path d={piece.path} fill={pic.hero?.accentBg ?? '#fff'}/>
      <image href={pic.src} width={side} height={side} preserveAspectRatio="xMidYMin slice" clipPath={'url(#'+clip+')'}/>
      <path d={piece.path} className="jig-seam"/>
    </g>
  </svg>;
}

function GridIcon({count}: {count: number}) {
  return <svg viewBox="-20 -20 640 640" aria-hidden="true">
    {cutPuzzle(count).map(p => <path key={p.id} d={p.path} stroke="white" fill="none" strokeWidth="32" strokeLinejoin="round"/>)}
  </svg>;
}

type Panel = 'scenes' | 'portraits' | 'album' | 'levels';
type Pick = (pic: Picture, count: number) => void;

function Picker({panel, pic, count, choose, close}: {
  panel: Panel; pic: Picture; count: number; choose: Pick; close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState(panel);
  const album = puzzleBook().album;
  const list = tab === 'scenes' ? scenes : tab === 'portraits' ? portraits : album.map(page => puzzlePages.get(page)!);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return <dialog ref={dialog} className="jig-picker" aria-label="Выбор пазла" onCancel={close}>
    <nav>
      {tab !== 'levels' && <>
        <button aria-pressed={tab === 'scenes'} aria-label="Мультфильм" onClick={()=>setTab('scenes')}><Crown/></button>
        <button aria-pressed={tab === 'portraits'} aria-label="Портреты" onClick={()=>setTab('portraits')}><Users/></button>
        <button aria-pressed={tab === 'album'} aria-label="Собранные пазлы" disabled={!album.length} onClick={()=>setTab('album')}>
          <img alt="" src={star}/>
        </button>
        <button aria-label="Случайный пазл" onClick={()=>{
          const others = list.filter(p => p !== pic);
          choose(others[Math.floor(Math.random()*others.length)] ?? nextScene(pic),count);
        }}><Dices/></button>
      </>}
      <button aria-label="Закрыть" onClick={close}><X/></button>
    </nav>
    {tab === 'levels' ? <div className="jig-levels">
      {counts.map(n => <button key={n} aria-label={'Деталей — '+n} aria-pressed={n===count}
        onClick={()=>n===count ? close() : choose(pic,n)}>
        <img src={pic.src} alt=""/><GridIcon count={n}/><b>{n}</b>
      </button>)}
    </div> : <div className="jig-pages" key={tab}>
      {list.map(p => <button key={p.page} aria-label={p.name} aria-pressed={pic === p}
        style={{background:p.hero?.accentBg}} onClick={()=>choose(p,count)}>
        <img src={p.src} loading="lazy" alt="" draggable={false}/>
        {album.includes(p.page) && <img className="jig-medal" src={star} alt="Собрано"/>}
      </button>)}
    </div>}
  </dialog>;
}

type Props = {initialCharacter: CharacterItem; soundEnabled: boolean; showPictures: () => void};
export function PuzzleGame({initialCharacter: friend, soundEnabled: audio, showPictures}: Props) {
  const [round, setRound] = useState(() => {
    const {count,current} = puzzleBook();
    const resume = current?.owner === friend.id ? current : undefined;
    const wants = wishes(friend.id).includes('puzzle') && !hasSticker(friend.id,'puzzle');
    const pic = resume ? puzzlePages.get(resume.page)! : wants ? portrait(friend) : nextScene();
    return {pic, count, placed:resume?.placed ?? [], turn:0};
  });
  const choose: Pick = (pic,count) => {
    sound.playGameFlip(audio);
    if (pic.hero) playVoice('hero_'+pic.hero.id,audio,undefined,'replace');
    savePuzzle(friend.id,pic.page,count,[]);
    setRound({pic,count,placed:[],turn:round.turn+1});
  };
  return <Table key={round.turn} pic={round.pic} count={round.count} initial={round.placed}
    friend={friend} audio={audio} choose={choose} showPictures={showPictures}/>;
}

type Point = {x:number; y:number};
type Grip = Point & {id:number; moved:boolean};
type Drag = Point & {piece:Piece; near:boolean; size:number};

function Table({pic, count, initial, friend, audio, choose, showPictures}: {
  pic: Picture; count: number; initial: number[]; friend: CharacterItem; audio: boolean;
  choose: Pick; showPictures: () => void;
}) {
  const [pieces] = useState(() => cutPuzzle(count));
  const [order] = useState(() => {
    const deck = pieces.filter(p => !initial.includes(p.id));
    for (let i=deck.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1));
      [deck[i],deck[j]] = [deck[j],deck[i]];
    }
    return deck;
  });
  const [ready,setReady] = useState(false);
  const [failed,setFailed] = useState(false);
  const [placed,setPlaced] = useState(initial);
  const [panel,setPanel] = useState<Panel|null>(null);
  const [hint,setHint] = useState<Piece|null>(null);
  const [drag,setDrag] = useState<Drag|null>(null);
  const [mood,setMood] = useState('');
  const [next] = useState(() => nextScene(pic));
  const timer = useRef<number>(0);
  const board = useRef<HTMLDivElement>(null);
  const grip = useRef<Grip|null>(null);
  const from = useRef<HTMLButtonElement>(null);
  const to = useRef<HTMLSpanElement>(null);
  const clean = useRef(true);
  const done = placed.length === count;
  useGift(done);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Deal a new piece into the empty spot. The other pieces stay where Anna left them.
  const tray: (Piece|undefined)[] = Array.from({length:Math.min(count,6)},(_,i)=>order[i]);
  placed.slice(initial.length).forEach((id,i)=>{
    const seat = tray.findIndex(p => p?.id === id);
    tray[seat] = order[6+i];
  });
  const idle = useStepHint(String(placed.length), 4300, 6200, ready && !done && !drag && !panel);
  const guide = !done && !drag && !panel ? hint ?? (idle ? tray.find(Boolean) : null) : null;
  const actor = pic.hero ?? friend;
  const face = done && !reduced() && hasReactionAnim(actor.id,'dance') ? reactionAnimUrl(actor.id,'dance')
    : hasEmotion(actor.id,mood) ? emotionUrl(actor.id,mood) : actor.imageSrc;

  function react(name: string, help: Piece|null = null) {
    clearTimeout(timer.current);
    setHint(help);
    setMood(name);
    timer.current = window.setTimeout(()=>{setHint(null);setMood('')},help ? 3300 : 930);
  }
  function near(p: Piece, x: number, y: number) {
    const b = board.current!.getBoundingClientRect();
    const dx = (x-b.left)*side/b.width - p.x - p.w/2;
    const dy = (y-b.top)*side/b.height - p.y - p.h/2;
    return Math.abs(dx) <= p.w*.66 && Math.abs(dy) <= p.h*.66;
  }
  function celebrate() {
    sound.playGameReward(audio);
    if (!reduced()) void confetti({particleCount:72, spread:96, origin:{y:.63}, disableForReducedMotion:true});
  }
  function place(p: Piece, start: Point) {
    if (!ready || done || placed.includes(p.id)) return;
    const b = board.current!.getBoundingClientRect();
    const x = b.left+(p.x+p.w/2)*b.width/side, y = b.top+(p.y+p.h/2)*b.height/side;
    const slot = board.current!.querySelector<HTMLElement>('[data-slot="'+p.id+'"]')!;
    slot.style.setProperty('--dx',(start.x-x)+'px');
    slot.style.setProperty('--dy',(start.y-y)+'px');
    const progress = [...placed,p.id];
    setPlaced(progress);
    savePuzzle(friend.id,pic.page,count,progress);
    sound.playGameOk(audio,placed.length);
    if (!reduced()) sparkleBurst(x,y,10);
    react(progress.length%2 ? 'joy' : 'laugh');
    if (progress.length === count) {
      recordRoundComplete('puzzle',clean.current);
      if (pic.hero) earnSticker(pic.hero.id,'puzzle');
      celebrate();
      sayRandom('win',6,audio);
    }
  }
  function cancel(e: React.PointerEvent) {
    if (grip.current?.id !== e.pointerId) return;
    grip.current=null;
    setDrag(null);
  }
  const bind = (piece: Piece) => ({
    onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
      if (!e.isPrimary || e.button !== 0 || grip.current) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      grip.current = {id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
      react('curious');
      sound.playGamePop(audio,1);
    },
    onPointerMove(e: React.PointerEvent) {
      const g = grip.current;
      if (!g || g.id !== e.pointerId) return;
      const x=e.clientX, y=e.clientY;
      if (!g.moved && Math.hypot(x-g.x,y-g.y)<10) return;
      g.moved=true;
      const hit = near(piece,x,y);
      if (hit && !drag?.near) sound.playGameAnticipate(audio);
      setDrag({piece,x,y,near:hit,size:board.current!.clientWidth*(piece.w+2*piece.pad)/side});
    },
    onPointerUp(e: React.PointerEvent) {
      const g = grip.current;
      if (!g || g.id !== e.pointerId) return;
      const x=e.clientX, y=e.clientY;
      cancel(e);
      if ((!g.moved && Math.hypot(x-g.x,y-g.y)<10) || near(piece,x,y)) {
        place(piece,{x,y});
        return;
      }
      const b = board.current!.getBoundingClientRect();
      if (x>=b.left && x<=b.right && y>=b.top && y<=b.bottom) {
        clean.current=false;
        recordGameMistake('puzzle');
        react('surprised',piece);
        sound.playGamePop(audio,0);
      }
    },
    onPointerCancel:cancel, onLostPointerCapture:cancel,
    onClick(e: React.MouseEvent<HTMLButtonElement>) {
      if (e.detail || grip.current) return;
      const b=e.currentTarget.getBoundingClientRect();
      place(piece,{x:b.left+b.width/2,y:b.top+b.height/2});
    },
  });

  return <section className="jig" aria-label="Пазл" data-page={pic.page} data-done={done}>
    <div className="jig-tools">
      <button className="jig-hero" aria-label={done?'Салют':'Подсказать'} disabled={!ready} onClick={()=>{
        if (done) celebrate();
        else { react('curious',tray.find(Boolean));sound.playGamePop(audio,2); }
      }}><img alt={actor.name} src={face}/></button>
      <div className="jig-stars" role="progressbar" aria-label="Собрано деталей" aria-valuenow={placed.length} aria-valuemin={0} aria-valuemax={count}>
        {[1,2,3].map(n=><img key={n} src={star} alt="" data-won={placed.length*3>=count*n}/>)}
      </div>
      <button className="jig-grid" aria-label="Сколько деталей" onClick={()=>setPanel('levels')}><GridIcon count={count}/></button>
      <button className="jig-gallery" aria-label="Выбрать картинку" onClick={()=>setPanel('scenes')}><Images/></button>
    </div>
    <div className="jig-space">
      <div className="jig-layout">
        <div className="jig-frame">
          <div className="jig-board" ref={board} style={{backgroundColor:pic.hero?.accentBg}}>
            <img className="jig-photo" src={pic.src} alt={pic.name} draggable={false}
              onLoad={()=>setReady(true)} onError={()=>setFailed(true)}/>
            {ready && <>
              {!done && <svg className="jig-outline" viewBox="0 0 600 600" aria-hidden="true">
                {pieces.map(p=><path key={p.id} d={p.path} data-lit={guide===p || drag?.near && drag.piece===p}/>)}
              </svg>}
              {pieces.map(p=><span key={p.id} data-slot={p.id} className="jig-slot" ref={guide===p ? to : undefined}
                style={{left:percent(p.x-p.pad),top:percent(p.y-p.pad),width:percent(p.w+2*p.pad),height:percent(p.h+2*p.pad)}}>
                {placed.includes(p.id) && <Tile piece={p} pic={pic}/>}
              </span>)}
            </>}
            {!ready && (failed ?
              <button className="jig-fallback" aria-label="Собрать другую картинку"
                onClick={()=>choose(pic.hero ? next : portrait(friend),count)}><Images/></button>
              : <img className="jig-loading" src={star} alt="Загружается"/>)}
          </div>
        </div>
        <div className="jig-box" data-small={count===4} data-portrait={!!pic.hero}>
          {done ? <div className="jig-final">
            <button aria-label="Собрать заново" onClick={()=>choose(pic,count)}><RotateCw/></button>
            <button aria-label="Картины в домике" onClick={showPictures}><img src="/assets/nest/house.webp" alt=""/></button>
            <button aria-label="Следующий пазл" onClick={()=>choose(next,count)}>
              <img src={next.src} alt=""/><Play fill="white"/>
            </button>
          </div> : tray.map((p,i)=>
            p ? <button className="jig-piece" aria-label={'Деталь '+(p.id+1)} data-piece={p.id} key={p.id}
              data-hint={guide===p} data-picked={drag?.piece===p} ref={guide===p ? from : undefined}
              disabled={!ready} {...bind(p)}>{ready && <Tile piece={p} pic={pic} loose/>}</button>
            : <span className="jig-empty" key={'empty'+i}><Check/></span>)}
        </div>
      </div>
    </div>
    {drag && <span className="jig-carry" style={{width:drag.size,left:drag.x,top:drag.y}}><Tile piece={drag.piece} pic={pic}/></span>}
    <GestureHint show={!!guide && !reduced()} target={to} from={from} kind="drag" noRing/>
    {panel && <Picker panel={panel} pic={pic} count={count} choose={choose} close={()=>setPanel(null)}/>}
  </section>;
}
