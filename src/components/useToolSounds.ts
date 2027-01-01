import {useEffect,useRef} from 'react';
import {soundEngine} from '../utils/soundEngine';
import {isVoicePlaying} from '../utils/voice';

export const tools=['drill','driver','hammer'];
const clips=new Map<string,AudioBuffer>();
function preload(ctx:AudioContext,name:string){
  if(clips.has(name))return;
  // Fetch whole clips so iOS and the offline cache use the same files.
  fetch('/assets/workshop/'+name+'.mp3')
    .then(response=>{if(!response.ok)throw Error(name);return response.arrayBuffer()})
    .then(data=>ctx.decodeAudioData(data))
    .then(audio=>clips.set(name,audio))
    .catch(()=>{/* A tap still gets immediate feedback before the file arrives. */});
}

export function useToolSounds(enabled:boolean){
  const current=useRef<AudioBufferSourceNode|null>(null);
  const fallback=useRef(0);
  useEffect(()=>{
    if(!enabled)return;
    const ctx=soundEngine.ensureContext();
    if(ctx)tools.forEach(name=>preload(ctx,name));
    return ()=>{
      clearTimeout(fallback.current);
      current.current?.stop();
      current.current=null;
    };
  },[enabled]);
  return (stage:number,hits:number)=>{
    if(!enabled)return;
    const ctx=soundEngine.ensureContext();
    const clip=clips.get(tools[stage]);
    const hammer=stage===2;
    // The animation's hammer reaches the head at 65% of its 300 ms swing.
    const delay=hammer ? .19 : 0;
    if(!ctx||!clip){
      fallback.current=window.setTimeout(()=>soundEngine.playClack(enabled,stage),delay*1000);
      return;
    }
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=clip;
    source.playbackRate.value=hammer ? .93+.08*hits : 1;
    gain.gain.value=(isVoicePlaying() ? .39 : .68)*(hammer ? .8 : 1);
    source.connect(gain).connect(ctx.destination);
    source.onended=()=>{
      source.disconnect();gain.disconnect();
      if(current.current===source)current.current=null;
    };
    source.start(ctx.currentTime+delay);
    current.current=source;
  };
}
