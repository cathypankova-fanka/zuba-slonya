import React,{useEffect,useRef,useState} from 'react';
import {Lightbulb,Snowflake,Star,Undo2} from 'lucide-react';
import {PrincessDoll,readOutfits} from '../components/PrincessDoll';
import {GestureHint,sparkleBurst,useStepHint} from '../components/CookKit';
import {useCarry,type XY} from '../components/useCarry';
import {soundEngine as sound} from '../utils/soundEngine';
import {playVoice,stopVoice} from '../utils/voice';
import {art,award,showFir} from '../home/collection';
import {Fir,garlands,Lights} from './Fir';
import {OrnamentShelf} from './OrnamentShelf';
import {branch,complete,countToys,currentTree,emptyTree,ornaments,saveTree,slots,surprises,toys,winter,type Toy,type Tree} from './tree';

const asset=(id:string)=>'/assets/design/ui/btn_'+id+'.webp';
const wishes:Toy[]=['red','bunny','blue','ginger','heart'];
type Delivery={toy:Toy;slot:number;key:number};
type Props={audio:boolean;home:()=>void};

export function TreeGame({audio,home}:Props){
  const [outfit]=useState(()=>({...readOutfits()[0],hand:-1}));
  const [tree,set]=useState(currentTree);
  const history=useRef<Tree[]>([]);
  const [snow,weather]=useState(true);
  const [delivery,send]=useState<Delivery|null>(null);
  const [aim,hover]=useState(-1);
  const [swing,ring]=useState(-1);
  const [party,cheer]=useState(false);
  const [surprise,unwrap]=useState<Toy|null>(null);
  const [ready,loaded]=useState(false);
  const field=useRef<HTMLDivElement>(null);
  const pine=useRef<HTMLDivElement>(null);
  const first=useRef<HTMLButtonElement>(null);
  const princess=useRef<HTMLButtonElement>(null);
  const wish=useRef<HTMLButtonElement>(null);
  const bulbs=useRef<HTMLButtonElement>(null);
  const count=countToys(tree);
  const goal=count<5?wishes[count]:!tree.branches[0]?'star':null;
  const done=complete(tree);
  const hint=useStepHint(String(count)+goal+tree.lights,3800,7600,ready&&!delivery&&!party&&!done);
  const arrived=useRef(false);
  useEffect(()=>{
    if(!ready||arrived.current)return;
    arrived.current=true;
    playVoice(done?'fir_win':'fir_hello',audio,undefined,'replace');
  },[ready,audio,done]);
  useEffect(()=>()=>stopVoice(),[]);
  useEffect(()=>{
    if(!delivery)return;
    const t=setTimeout(()=>{
      send(null);ring(delivery.slot);
      const r=pine.current!.getBoundingClientRect();
      const [x,y]=slots[delivery.slot];
      sparkleBurst(r.x+x*r.width/100,r.y+y*r.height/100,11);
      sound.playStickerChime(audio);
    },matchMedia('(prefers-reduced-motion: reduce)').matches?85:950);
    return ()=>clearTimeout(t);
  },[delivery,audio]);
  useEffect(()=>{
    if(swing<0)return;
    const t=setTimeout(()=>ring(-1),720);
    return ()=>clearTimeout(t);
  },[swing]);
  useEffect(()=>{
    if(!party)return;
    const t=setTimeout(()=>cheer(false),2800);
    return ()=>clearTimeout(t);
  },[party]);
  useEffect(()=>{
    if(!surprise)return;
    const t=setTimeout(()=>unwrap(null),1210);
    return ()=>clearTimeout(t);
  },[surprise]);
  function celebrate(){
    cheer(true);weather(true);sound.playGameReward(audio);
    playVoice('fir_win',audio,undefined,'replace');
    sparkleBurst(innerWidth*.52,innerHeight*.38,42);
  }
  useEffect(()=>{
    if(!done||delivery||tree.won)return;
    const next={...tree,won:true};
    saveTree(next);set(next);award('fir');celebrate();
  },[done,tree,delivery]);
  function change(next:Tree){
    history.current=[...history.current.slice(-29),tree];
    set(next);saveTree(next);
  }
  function undo(){
    const prev=history.current.pop();
    if(!prev)return;
    send(null);ring(-1);cheer(false);
    const next={...prev,won:prev.won||tree.won,opened:tree.opened};
    saveTree(next);set(next);sound.playEraseSwoosh(audio);
  }
  function locate(toy:Toy,p?:XY,from?:number){
    if(!p)return branch(tree,toy);
    const r=pine.current!.getBoundingClientRect();
    const x=(p.x-r.x)*100/r.width,y=(p.y-r.y)*100/r.height;
    const person=princess.current!.getBoundingClientRect();
    if(from===undefined&&p.x>=person.left-12&&p.x<=person.right&&p.y>=person.top-16&&p.y<=person.bottom+12&&x<20)
      return branch(tree,toy);
    if(x<-10||x>110||y< -15||y>101)return -1;
    return branch(tree,toy,{x,y});
  }
  function hang(toy:Toy,i:number,from?:number,opened=tree.opened){
    if(i<0)return;
    const branches=tree.branches.slice();
    if(from!==undefined)branches[from]=branches[i];
    branches[i]=toy;
    change({...tree,branches,opened});
    ring(-1);send({toy,slot:i,key:performance.now()});sound.playTapPop(audio,4+count%5);
  }
  function present(){
    if(surprise)return;
    const toy=surprises[tree.opened];
    if(!toy){celebrate();return}
    const free=tree.branches.findIndex((t,i)=>!t&&i>0);
    unwrap(toy);cheer(false);
    if(free>0)hang(toy,branch(tree,toy),undefined,tree.opened+1);
    else change({...tree,opened:tree.opened+1});
    sound.playGameReward(audio);
    const r=pine.current!.getBoundingClientRect();
    sparkleBurst(r.right-r.width*.21,r.bottom-12,26);
  }
  function chime(i:number){
    ring(i);
    const r=pine.current!.getBoundingClientRect();
    sparkleBurst(r.x+r.width*slots[i][0]/100,r.y+r.height*slots[i][1]/100,8);
    sound.playXylo(audio,[392,440,523,659,784,880][i%6]);
  }
  const moving=useCarry((i,p)=>{
    hover(-1);
    const toy=tree.branches[i];
    if(!toy)return;
    if(!p){chime(i);return}
    if(p.y>field.current!.getBoundingClientRect().bottom+12){
      const branches=tree.branches.slice();
      branches[i]=null;
      change({...tree,branches});sound.playEraseSwoosh(audio);return;
    }
    const dest=locate(toy,p,i);
    if(dest===i)chime(i);else hang(toy,dest,i);
  });
  const held=moving.carry&&tree.branches[moving.carry.index];
  const mark=held&&moving.carry?locate(held,moving.carry,moving.carry.index):aim;
  function illuminate(){
    change({...tree,lights:!tree.lights});
    if(tree.lights)sound.playClack(audio);
    else sound.playStickerChime(audio);
  }
  function help(){
    if(goal)hang(goal,branch(tree,goal));
    else if(!tree.lights)illuminate();
    else celebrate();
  }
  function visit(){
    showFir();sound.playGameOk(audio);home();
  }
  // Coordinates use the same local box as the tree, so the hand still meets
  // the branch when the device rotates in the middle of a delivery.
  const [x,y]=slots[delivery?.slot??0];
  const endX=32.5+x*.65,endY=10+y*.88;
  const actorX=endX-16,actorY=Math.max(2,Math.min(39,endY-22));
  const style={
    '--stand-x':actorX+'%','--stand-y':actorY+'%',
    '--hand-x':actorX+16+'%','--hand-y':actorY+22+'%',
    '--end-x':endX+'%','--end-y':endY+'%',
  } as React.CSSProperties;
  return <section className="winter" aria-label="Ёлочка с Хи-Хи" data-lit={tree.lights} data-done={done} data-party={party}>
    <img className="winter-room" src={winter('room')} alt="" fetchPriority="high" onLoad={()=>loaded(true)} onError={()=>loaded(true)}/>
    {snow&&<div className="winter-snow" aria-hidden>{Array.from({length:34},(_,i)=>
      <i key={i} style={{left:(i*37)%101+'%',animationDelay:-(i%10)*1.12+'s',animationDuration:4+i%6+'s'}}/>)}</div>}
    <div className="winter-field" ref={field}>
      <div className="winter-scene" style={style}>
        <div className="winter-pine" ref={pine}>
          <Fir tree={tree} bind={moving.bind} aim={mark} swing={swing} hidden={moving.carry?.index??delivery?.slot}/>
        </div>
        <button ref={princess} aria-label="Принцесса Хи-Хи" className="winter-princess" data-carry={!!delivery}
          data-floating={actorY<34&&!!delivery} onClick={()=>{
            if(done)celebrate();
            else{playVoice('fir_help',audio,undefined,'replace');sound.playTapPop(audio,2)}
          }}>
          <img alt="" className="winter-cloud" src="/assets/items/accessories/cloud_sticker.webp"/>
          <PrincessDoll id={0} outfit={outfit}/>
        </button>
        {!delivery&&!party&&<button ref={wish} className="winter-wish" onClick={done?visit:help}
          aria-label={done?'Отнести ёлку в домик':goal?'Хи-Хи просит — '+toys[goal]:'Хи-Хи просит зажечь огоньки'}>
          {count<5&&<span className="winter-progress">{wishes.map((id,i)=>
            <Star key={id} fill={i<count?'#ffe445':'#b09be1'} stroke={i<count?'#ff8b1a':'#fff'}/>)}</span>}
          {done?<img alt="" src={art('house')}/>:goal?<img alt="" src={winter(goal)}/>:<Lightbulb fill="#fff578"/>}
        </button>}
        {delivery&&<img key={delivery.key} alt="" className="winter-flight" data-toy={delivery.toy} src={winter(delivery.toy)}/>}
        {done&&<button className="winter-present" aria-label={tree.opened<surprises.length?'Открыть сюрприз':'Праздничный снегопад'} onClick={present}>
          <img src={surprise?'/assets/items/party/gift_open.webp':'/assets/items/party/gift_red.webp'} alt=""/>
          {surprise&&<img className="winter-secret" src={winter(surprise)} alt=""/>}
        </button>}
      </div>
    </div>
    <div className="winter-actions">
      <button aria-label="Отменить украшение" disabled={!history.current.length} onClick={undo}><Undo2/></button>
      <button aria-label="Снять украшения" disabled={!count&&!tree.branches[0]&&!tree.lights}
        onClick={()=>{send(null);cheer(false);change({...emptyTree(),opened:tree.opened});sound.playEraseSwoosh(audio)}}><img src={asset('trash')} alt=""/></button>
      <button aria-label="Снег" aria-pressed={snow} onClick={()=>{weather(!snow);sound.playBubblePop(audio)}}><Snowflake/></button>
      <button ref={bulbs} aria-label="Гирлянда" aria-pressed={tree.lights} onClick={illuminate}><Lightbulb fill="#fff379"/></button>
      <button aria-label="Поставить ёлку дома" data-done={done} onClick={visit}><img alt="" src={art('house')}/></button>
    </div>
    {tree.lights&&<div className="winter-colors">{garlands.map((name,i)=>
      <button key={i} aria-label={name} aria-pressed={tree.garland===i}
        onClick={()=>{change({...tree,garland:i});sound.playXylo(audio,520+80*i)}}>
        <Lights id={i} lit={false} sample/>
      </button>)}</div>}
    <OrnamentShelf opened={tree.opened} first={first} audio={audio} preview={(i,p)=>hover(i<0?-1:locate(ornaments[i],p))}
      drop={(i,p)=>hang(ornaments[i],locate(ornaments[i],p))}/>
    {moving.carry&&held&&<img className="fir-drag" src={winter(held)} alt=""
      style={{left:moving.carry.x,top:moving.carry.y}}/>}
    {!ready&&<div className="winter-loading" role="status" aria-label="Открываем зимнюю комнату"><img alt="" src={winter('star')}/></div>}
    <GestureHint show={hint} kind={count===0?'drag':'tap'} target={count===0?princess:goal?wish:bulbs}
      from={count===0?first:undefined}/>
  </section>;
}
