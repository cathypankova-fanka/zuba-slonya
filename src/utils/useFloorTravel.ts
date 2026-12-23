import { useEffect, useRef } from 'react';
import { playVoice, whenVoiceIdle } from './voice';

// Move one floor at a time. Both the motion and the announcement must
// finish before advancing. With audio off only the motion sets the pace.
export function useFloorTravel(soundEnabled:boolean) {
  const active=useRef(false);
  const timer=useRef<number | undefined>(undefined);
  useEffect(()=>()=>{active.current=false;window.clearTimeout(timer.current)},[]);
  return (from:number,to:number,ms:number,move:(n:number)=>void,display:(n:number)=>void,arrive:()=>void)=>{
    active.current=true;
    const direction=Math.sign(to-from);
    function travel(n:number){
      move(n);
      timer.current=window.setTimeout(()=>{
        display(n);
        const advance=()=>{
          if(!active.current)return;
          if(n===to){active.current=false;arrive()}
          else travel(n+direction);
        };
        const speaking=playVoice('d_'+n,soundEnabled,undefined,'replace');
        timer.current=window.setTimeout(()=>{
          if(speaking)whenVoiceIdle(advance);
          else advance();
        },ms/2);
      },ms/2);
    }
    travel(from+direction);
  };
}
