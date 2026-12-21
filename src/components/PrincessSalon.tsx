import React, { useRef, useState } from 'react';
import { FlipHorizontal2 } from 'lucide-react';
import { Outfit, PrincessDoll, princesses } from './PrincessDoll';
import { brushes, features, MakeupIcon, Mark, Point } from './Makeup';
import { soundEngine } from '../utils/soundEngine';

const paints = ['#fa3679','#ff8051','#ffc21b','#13bf97','#26a1fb','#a049ea','#fff5d5'];
const names = ['Помада','Тени','Румяна','Кисть','Сердечки','Звёзды','Цветы','Бабочки'];
interface Props {
  model:number; outfit:Outfit; onChange:(marks:Mark[])=>void;
  soundEnabled:boolean; done:()=>void;
}
type Gesture={id:number;mark:Mark;fromTray:boolean;start:Point};

export function PrincessSalon({model,outfit,onChange,soundEnabled,done}: Props) {
  const [tool,setTool]=useState<Mark['tool']>('lip');
  const [color,setColor]=useState(paints[0]);
  const [mirror,setMirror]=useState(false);
  const [stroke,setStroke]=useState<Mark|null>(null);
  const [tip,setTip]=useState<Point|null>(null);
  const [cleared,setCleared]=useState<Mark[]>([]);
  const glass=useRef<HTMLDivElement>(null);
  const pointer=useRef<Gesture|null>(null);
  const marks=outfit.marks??[];
  const {mouth,low,eye,lid}=features[model];
  function draw(e:React.PointerEvent){
    const gesture=pointer.current;
    if(!gesture||gesture.id!==e.pointerId||!glass.current)return;
    const {mark,fromTray,start}=gesture;
    if(fromTray&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<7&&!mark.points.length)return;
    setTip([e.clientX,e.clientY]);
    const box=glass.current.getBoundingClientRect();
    let x=Math.round(30+(e.clientX-box.left)*340/box.width);
    let y=Math.round((e.clientY-box.top)*306/box.height);
    const t=mark.tool;
    const stamp=!['lip','shadow','blush','brush'].includes(t);
    if(t==='lip'){
      if(Math.abs(x-200)>48||y<mouth-18||y>low+19)return;
      x=Math.max(177,Math.min(223,x));y=Math.min(low,Math.max(mouth,y));
    }else if(t==='shadow'){
      const cx=x<200?eye:400-eye;
      if(Math.abs(x-cx)>41||Math.abs(y-lid)>36)return;
      y=lid;x=Math.min(cx+21,Math.max(cx-21,x));
    }else if(t==='blush'){
      if(Math.abs(x-200)>92||Math.abs(y-219)>41)return;
      const side=x<200?-1:1;
      x=200+side*Math.min(55,Math.max(33,Math.abs(x-200)));
      y=Math.max(210,Math.min(231,y));
    }else if(Math.hypot((x-200)/99,(y-174)/85)>1)return;
    const last=mark.points.at(-1);
    if(last&&Math.hypot(x-last[0],y-last[1])<(t==='blush'?8:2))return;
    if(mark.points.length>=(t==='blush'?24:320))return;
    const pt:Point=[x,y];
    mark.points=stamp?[pt]:[...mark.points,pt];
    setStroke({...mark});
  }
  function begin(e:React.PointerEvent,t=tool,fromTray=false){
    if(pointer.current||!e.isPrimary||e.button!==0)return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setTool(t);
    pointer.current={id:e.pointerId,mark:{tool:t,color,points:[],mirror:mirror&&t!=='lip'},fromTray,start:[e.clientX,e.clientY]};
    soundEngine.playGamePop(soundEnabled,brushes.indexOf(t)+2);
    draw(e);
  }
  function finish(e:React.PointerEvent){
    const g=pointer.current;
    if(!g||g.id!==e.pointerId)return;
    if(e.type==='pointerup'){
      draw(e);
      if(g.mark.points.length){
        onChange([...marks.slice(-79),g.mark]);
        setCleared([]);
        soundEngine.playGamePop(soundEnabled,7);
      }
    }
    pointer.current=null;setTip(null);setStroke(null);
  }
  const bind={onPointerMove:draw,onPointerUp:finish,onPointerCancel:finish,onLostPointerCapture:finish};
  const targets=tool==='lip'?[[200,(mouth+low)/2]]:tool==='shadow'?[[eye,lid],[400-eye,lid]]:tool==='blush'?[[151,218],[249,218]]:[];
  return <div className="princess-salon">
    <div className="beauty-mirror" ref={glass} aria-label={'Макияж — '+princesses[model]}
      onPointerDown={e=>begin(e)} {...bind}>
      <PrincessDoll id={model} outfit={stroke?{...outfit,marks:[...marks,stroke]}:outfit} closeup/>
      {!stroke&&!marks.some(m=>m.tool===tool)&&targets.map(([x,y])=>
        <span key={x} className="makeup-guide" style={{left:(x-30)/3.4+'%',top:y/3.06+'%'}}/>)}
    </div>
    <div className="beauty-case">
      <div className="makeup-paints">{paints.map((c,i)=><button key={c} type="button" aria-pressed={color===c}
        aria-label={['Розовый','Коралловый','Золотой','Мятный','Голубой','Фиолетовый','Жемчужный'][i]}
        style={{backgroundColor:c}} onClick={()=>{setColor(c);soundEngine.playGamePop(soundEnabled,i+1)}}/>)}</div>
      <div className="makeup-tools">{brushes.map((t,i)=><button type="button" key={t} aria-label={names[i]} aria-pressed={tool===t}
        onPointerDown={e=>begin(e,t,true)} {...bind} onClick={e=>{if(!e.detail)setTool(t)}}>
        <MakeupIcon tool={t} color={color}/>
      </button>)}</div>
      <div className="makeup-actions">
        <button type="button" aria-label="Смыть всё" disabled={!marks.length} onClick={()=>{setCleared(marks);onChange([]);soundEngine.playGameFlip(soundEnabled)}}><img src="/assets/design/ui/btn_trash.webp" alt=""/></button>
        <button type="button" aria-label="Отменить мазок" disabled={!marks.length&&!cleared.length} onClick={()=>{onChange(marks.length?marks.slice(0,-1):cleared);setCleared([]);soundEngine.playGameFlip(soundEnabled)}}><img src="/assets/design/ui/btn_back.webp" alt=""/></button>
        <button type="button" aria-label="Симметрия" aria-pressed={mirror} onClick={()=>{setMirror(!mirror);soundEngine.playStickerChime(soundEnabled)}}><FlipHorizontal2/></button>
        <button type="button" aria-label="Закончить макияж" onClick={done}><img src="/assets/design/ui/btn_check.webp" alt=""/></button>
      </div>
    </div>
    {tip&&<span className="makeup-tip" style={{left:tip[0],top:tip[1]}}><MakeupIcon tool={tool} color={color}/></span>}
  </div>;
}
