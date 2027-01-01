import React,{useRef,useState} from 'react';
import {Check,ChevronRight,Image as Landscape,Palette,RotateCcw,Users} from 'lucide-react';
import {CHARACTERS} from '../data/characters';
import {emotionUrl,hasEmotion} from '../data/emotionAssets';
import {soundEngine as sound} from '../utils/soundEngine';
import {playVoice} from '../utils/voice';
import {useCarry} from '../components/useCarry';
import {club,loft,printPhoto,type Print,type Snapshot} from './collection';
import {walls} from './Neighborhood';
import {finds} from './world';
import './photos.css';

const hats=['party_hat','crown','bunny_ears','cowboy_hat','flower_crown','wizard_hat','bow','chef_hat','frog_hat','pirate_hat'];
const labels=['Колпачок','Корона','Заячьи ушки','Ковбойская шляпа','Венок','Шляпа волшебника','Бант','Колпак повара','Шапка лягушонка','Пиратская шляпа'];
const moods=['joy','laugh','surprised','shy','sleepy','curious'];
const hat=(id:string)=>'/assets/items/accessories/'+id+'.webp';
const scenes=[...walls,club('night'),...finds.map(w=>w.wall)];
const borders=['#ff79a1','#04b78f','#ffb433','#9257e9','#27aeef'];
const people=new Map(CHARACTERS.map(c=>[c.id,c]));
type Face=Snapshot['people'][number];
export const pose=(id:string,hat=''):Face=>({id,hat,mood:'joy'});
export function firstPicture(ids:string[],scene:number,party=false):Snapshot{
  const subjects=[...new Set(ids)].filter(id=>people.has(id)).slice(0,3);
  return {scene,border:0,people:(subjects.length?subjects:['baby']).map(id=>pose(id,party?'party_hat':''))};
}
export function Frame({photo,onPose,selected}:{photo:Snapshot;onPose?:(i:number)=>void;selected?:number}){
  return <span className="print-edge" style={{backgroundColor:borders[photo.border]}}>
    <span className="print-view" style={{backgroundImage:'url('+(scenes[photo.scene]??walls[loft])+')'}} data-count={photo.people.length}>
      {photo.people.map((f,i)=>{
        const hero=people.get(f.id)!;
        const content=<>
          <img className="print-mood" alt="" src={hasEmotion(f.id,f.mood)?emotionUrl(f.id,f.mood):hero.imageSrc}/>
          {hats.includes(f.hat)&&<img className="print-hat" data-item={f.hat} alt="" src={hat(f.hat)}/>}
        </>;
        return onPose?<button className="print-person" data-person-id={f.id} key={f.id} aria-label={'Изменить позу — '+hero.name}
          aria-pressed={i===selected} onClick={()=>onPose(i)}>{content}</button>:
          <span key={f.id} className="print-person">{content}</span>;
      })}
      <img className="print-detail" alt="" src={club('gold')}/>
    </span>
  </span>;
}
type Props={initial:Snapshot;audio:boolean;hang:(pic:Print)=>void;review?:Print};
export function PhotoStudio({initial,audio,hang,review}:Props){
  const [pic,edit]=useState(initial);
  const [printed,show]=useState(review);
  const [slot,pick]=useState(0);
  const [tab,switchTab]=useState<'hats'|'friends'>('hats');
  const stage=useRef<HTMLDivElement>(null);
  const row=useRef<HTMLDivElement>(null);
  const update=(i:number,patch:Partial<Face>)=>{
    edit({...pic,people:pic.people.map((f,j)=>i===j?{...f,...patch}:f)});pick(i);
    sound.playTapPop(audio,3+i);
  };
  const {carry,bind}=useCarry((i,p)=>{
    if(printed||!stage.current)return;
    let j=slot;
    if(p){
      const area=stage.current.getBoundingClientRect();
      if(p.x<area.left-14||p.x>area.right+14||p.y<area.top-30||p.y>area.bottom+20)return;
      const distances=Array.from(stage.current.querySelectorAll('.print-person')).map(el=>{
        const r=el.getBoundingClientRect();
        return Math.abs(p.x-r.left-r.width/2);
      });
      j=distances.indexOf(Math.min(...distances));
    }
    const value=hats[i];
    update(j,{hat:pic.people[j].hat===value?'':value});
    if(!p)pick((j+1)%pic.people.length);
  });
  const choose=(id:string)=>{
    const at=pic.people.findIndex(f=>f.id===id);
    let next=pic.people.slice();
    if(at!==-1){
      if(next.length>1)next.splice(at,1);
    }else if(next.length===3)next[slot]=pose(id);
    else next.push(pose(id));
    edit({...pic,people:next});pick((slot+1)%next.length);
    sound.playGamePop(audio,next.length);
  };
  const capture=()=>{
    show(printPhoto(pic));sound.playClack(audio);sound.playStickerChime(audio);
    playVoice('fm_photo',audio,undefined,'replace');
  };
  return <div className="studio" data-review={!!printed}>
    <div className="studio-scene" ref={stage}>
      <Frame photo={pic} selected={slot} onPose={printed?undefined:i=>{
        const mood=moods[(moods.indexOf(pic.people[i].mood)+1)%moods.length];
        update(i,{mood});
      }}/>
    </div>
    {!printed&&<div className="studio-tray">
      <div className="studio-scroll" data-tab={tab} ref={row} key={tab}>
        {tab==='hats'?hats.map((h,i)=><button key={h} {...bind(i)} aria-label={labels[i]}><img src={hat(h)} alt=""/></button>):
          CHARACTERS.map(c=><button key={c.id} aria-label={'В кадр — '+c.name}
            aria-pressed={pic.people.some(f=>f.id===c.id)} onClick={()=>choose(c.id)}><img alt="" src={c.imageSrc}/></button>)}
      </div>
      <button className="studio-more" aria-label="Листать" onClick={()=>{
        const el=row.current!;
        el.scrollTo({left:el.scrollLeft+el.clientWidth>=el.scrollWidth-3?0:el.scrollLeft+el.clientWidth*.82,top:el.scrollTop+el.clientHeight>=el.scrollHeight-3?0:el.scrollTop+el.clientHeight*.95,behavior:'smooth'});
      }}><ChevronRight/></button>
    </div>}
    <div className="studio-actions">
      {printed?<><button aria-label="Сделать ещё снимок" onClick={()=>show(undefined)}><RotateCcw/></button>
        <button aria-label="Повесить фотографию" className="studio-save" onClick={()=>hang(printed)}><Check/></button></>:
        <><button aria-label="Друзья на фото" aria-pressed={tab==='friends'} onClick={()=>switchTab('friends')}><Users/></button>
        <button aria-label="Головные уборы" aria-pressed={tab==='hats'} onClick={()=>switchTab('hats')}><img alt="" src={hat('party_hat')}/></button>
        <button className="studio-shoot" aria-label="Фото" onClick={capture}><img alt="" src={club('snap')}/></button>
        <button aria-label="Сменить фон" onClick={()=>{edit({...pic,scene:(pic.scene+1)%scenes.length});sound.playGameFlip(audio)}}><Landscape/></button>
        <button aria-label="Сменить рамку" onClick={()=>{edit({...pic,border:(pic.border+1)%borders.length});sound.playBubblePop(audio)}}><Palette/></button></>}
    </div>
    {carry&&<img alt="" className="studio-carry" src={hat(hats[carry.index])} style={{left:carry.x,top:carry.y}}/>}
  </div>;
}
