import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { getActiveHelper, hasChosenHelper, HelperId, setActiveHelper } from '../utils/activeHelper';
import { playVoice } from '../utils/voice';

const names = { zuba: 'Зуба', slonya: 'Слоня' };

export function SplashScreen({voiceEnabled,onDone}:{voiceEnabled:boolean;onDone:()=>void}) {
  const [chosen,setChosen]=useState<HelperId|null>(null);
  const [previous]=useState(()=>hasChosenHelper()?getActiveHelper():null);
  const dialog=useRef<HTMLDialogElement>(null);
  const timer=useRef<number | undefined>(undefined);
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>{window.clearTimeout(timer.current);el.close()};
  },[]);
  const choose=(h:HelperId)=>{
    if(chosen)return;
    setActiveHelper(h);
    setChosen(h);
    playVoice('splash',voiceEnabled,undefined,'replace');
    timer.current=window.setTimeout(onDone,350);
  };
  return <dialog ref={dialog} className="welcome" aria-label="Выбери помощника"
    onCancel={e=>{e.preventDefault();if(previous&&!chosen)onDone()}}>
    {previous&&!chosen&&<button className="town-round welcome-close" aria-label="В городок" onClick={onDone}><X/></button>}
    <div className="welcome-pair">
      {(['zuba','slonya'] as const).map(h=>
        <button key={h} type="button" aria-label={names[h]} aria-pressed={(chosen??previous)===h}
          data-pick={chosen?chosen===h?'yes':'no':undefined} onClick={()=>choose(h)}>
          <img src={`/assets/princess/helpers/${h}.webp`} alt="" draggable={false}/>
          <span>{(chosen??previous)===h?<Check/>:<ArrowRight/>}</span>
        </button>)}
    </div>
  </dialog>;
}
