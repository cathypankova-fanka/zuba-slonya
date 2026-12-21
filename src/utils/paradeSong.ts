import { soundEngine } from './soundEngine';

export const BARS = [
  { f: 261.6, c: '#EF4444' }, { f: 293.7, c: '#F97316' }, { f: 329.6, c: '#FACC15' }, { f: 349.2, c: '#22C55E' },
  { f: 392.0, c: '#06B6D4' }, { f: 440.0, c: '#3B82F6' }, { f: 493.9, c: '#8B5CF6' }, { f: 523.3, c: '#EC4899' },
];

const key = 'anna.paradeMelody.v1';
export type Note = { bar: number; delay: number };

export function rememberSong(notes: Note[]) {
  try { localStorage.setItem(key,JSON.stringify(notes)); } catch { /* Optional. */ }
}

export function readSong(): Note[] {
  try {
    const notes = JSON.parse(localStorage.getItem(key) || 'null');
    if (Array.isArray(notes) && notes.length >= 3 && notes.length <= 24 && notes.every(n =>
      Number.isInteger(n.bar) && BARS[n.bar] && Number.isFinite(n.delay) && n.delay >= 0 && n.delay <= 850)) return notes;
  } catch { /* Use the starter tune. */ }
  return [0,2,4,7,5,4,2,4,1,0].map((bar,i) => ({bar,delay:i%3===0 ? 420 : 225}));
}

export function playParade(notes:Note[], light:(i:number)=>void, finish:()=>void) {
  let at=0;
  const timers = notes.map((n,i)=>{
    if (i) at+=n.delay;
    return window.setTimeout(()=>{
      light(n.bar);
      soundEngine.playXylo(true,BARS[n.bar].f);
    },at);
  });
  timers.push(window.setTimeout(finish,at+650));
  return ()=>timers.forEach(clearTimeout);
}
