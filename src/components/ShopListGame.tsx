import React,{useEffect,useRef,useState} from 'react';
import {Check,RefreshCw,ShoppingBasket,ListChecks} from 'lucide-react';
import {CHARACTERS,type CharacterItem} from '../data/characters';
import {GROCERY,type Good} from '../data/shopGoods';
import {outside,stock,visitPlace} from '../home/collection';
import {soundEngine as sound} from '../utils/soundEngine';
import {playVoice} from '../utils/voice';
import {shuffle} from './PlayKit';
import {GestureHint,useStepHint} from './CookKit';
import {useCarry} from './useCarry';
import {Bill,Finish,Goods,over,Shelf,Shopper,sparkle,type Travel,units} from './Market';
import {ClueBubble,fits,makeRound} from './ShopHeroesGame';

const anna=CHARACTERS.find(c=>c.id==='baby')!;
type Props={character:CharacterItem;soundEnabled:boolean;seller:boolean;ship:(items:Good[])=>void;travel:Travel};
type Kind='list'|'free'|'seller';

function orders(kind:Kind,friend:CharacterItem){
  const friends=shuffle(CHARACTERS.filter(c=>c!==friend&&c!==anna));
  const buyers=kind==='free'?[anna]:kind==='list'?[friend,...friends.slice(0,1),anna]:[friend,...friends.slice(0,3)];
  let prev:ReturnType<typeof makeRound>['clue']|undefined;
  return buyers.map((buyer,i)=>{
    const sale=makeRound(prev);
    prev=sale.clue;
    const shelf=shuffle(GROCERY).slice(0,9);
    const order=shuffle(shelf).slice(0,i===0?2:3).flatMap(g=>Array<Good>((i===2?2:1)+Math.floor(Math.random()*(i?3:2))).fill(g));
    return {buyer,clue:sale.clue,shelf:kind==='seller'?sale.shelf:shelf,order};
  });
}

export function ShopListGame(props:Props){
  const [free,change]=useState(false);
  const [session,start]=useState(0);
  const kind=props.seller?'seller':free?'free':'list';
  return <section className="mart" data-mode={kind} aria-label="Магазин Анны">
    <Counter {...props} key={kind+session} kind={kind} restart={()=>start(session+1)} change={()=>change(!free)}/>
  </section>;
}
type CounterProps=Props & {kind:Kind;restart:()=>void;change:()=>void};
function Counter({kind,seller,character,soundEnabled:audio,ship,travel,restart,change}:CounterProps){
  const [turns]=useState(()=>orders(kind,character));
  const [index,turn]=useState(0);
  const [cart,fill]=useState<Good[]>([]);
  const [sales,record]=useState<Good[]>([]);
  const [page,flip]=useState(0);
  const [checkout,pay]=useState(false);
  const [paid,confirm]=useState(false);
  const [done,finish]=useState(false);
  const {buyer,order,clue,shelf}=turns[index];
  const free=kind==='free';
  const full=free?cart.length>=6:seller?!!cart.length:cart.length===order.length;
  const basket=useRef<HTMLButtonElement>(null),customer=useRef<HTMLButtonElement>(null);
  const register=useRef<HTMLButtonElement>(null),coin=useRef<HTMLButtonElement>(null);
  const correct=(g:Good)=>free?!full:seller?fits(g,clue):units(cart,g.id)<units(order,g.id);
  const personal=()=>playVoice(seller?'hb_'+clue.v:'hero_'+buyer.id,audio,undefined,'replace');
  useEffect(()=>{
    if(free)return;
    const timer=window.setTimeout(()=>{
      if(seller){
        if(!index)playVoice('hb_start',audio,undefined,'replace');
        else playVoice('hero_'+buyer.id,audio,undefined,'replace');
        playVoice('hb_'+clue.v,audio);
      }else{
        personal();playVoice(index?'sl_next':'sl_start',audio);
      }
    },240);
    return ()=>clearTimeout(timer);
  },[index]);
  useEffect(()=>{
    if(!full||checkout||free)return;
    const timer=window.setTimeout(()=>pay(true),seller?1250:670);
    return ()=>clearTimeout(timer);
  },[full,index,checkout]);
  useEffect(()=>{
    if(checkout){sound.playGameOk(audio);playVoice('sl_pay',audio)}
  },[checkout]);
  useEffect(()=>{
    if(!paid)return;
    const timer=window.setTimeout(()=>{
      if(index+1===turns.length){
        finish(true);
        if(!free)playVoice(seller?'hb_done':'sl_all',audio);
      }else{
        turn(index+1);fill([]);confirm(false);pay(false);
      }
    },1350);
    return ()=>clearTimeout(timer);
  },[paid]);
  function add(g:Good){
    if(full||checkout)return;
    if(!correct(g)){
      playVoice(seller?'hb_wrong':order.includes(g)?'sl_enough':'sl_extra',audio,undefined,'replace');
      if(seller)playVoice('hb_'+clue.v,audio);
      return;
    }
    const n=units(cart,g.id)+1;
    fill([...cart,g]);
    sound.playGamePop(audio,n+2);
    if(seller)record([...sales,g]);
    playVoice(seller?'hb_yes_'+(index%3+1):'d_'+n,audio,undefined,'replace');
  }
  function take(g:Good){
    if(seller||checkout)return;
    fill(cart.filter((_,i)=>i!==cart.indexOf(g)));sound.playTapPop(audio);
  }
  function payment(){
    if(!checkout||paid)return;
    confirm(true);sound.playOvenDing(audio);sparkle(register);
    playVoice('sl_paid',audio,undefined,'replace');
  }
  const {carry,bind}=useCarry((_,p)=>{if(!p||over(register,p,36))payment()});
  const help=useStepHint(String(checkout),2200,6200,checkout&&!paid&&!carry);
  const pile=free?Array.from({length:9},(_,i)=>GROCERY[(page*9+i)%GROCERY.length]):shelf;
  if(done)return <Finish hero={buyer} cart={seller?sales:cart} mode={seller?'shopheroes':'shoplist'}
    audio={audio} travel={mode=>{
      if(!seller&&mode==='house'){
        stock(cart.map(g=>g.id));visitPlace(2);
      }
      travel(mode);
    }} again={restart} ship={seller?undefined:()=>ship(cart)}/>;
  return <div className="mart-layout" data-step={checkout?'pay':'choose'}>
    <div className="mart-rounds">{turns.map((_,i)=><span key={i} data-active={index===i}>
      {index>i||index===i&&paid?<img src={outside('coin')} alt=""/>:i+1}
    </span>)}</div>
    {!seller&&!checkout&&!cart.length&&<button className="mart-toggle" aria-label={free?'По списку':'Свои покупки'} onClick={change}>
      {free?<ListChecks/>:<ShoppingBasket/>}
    </button>}
    <div className="mart-request">
      <button className="mart-face" ref={customer} aria-label={buyer.name} onClick={personal} key={buyer.id}>
        <Shopper happy={paid||seller&&full} hero={buyer}/>
      </button>
      {seller?<ClueBubble clue={clue}/>:free?<div className="mart-free">
        {!checkout&&<button aria-label="Сменить продукты" onClick={()=>{flip((page+1)%Math.ceil(GROCERY.length/9));sound.playGameFlip(audio)}}><RefreshCw/></button>}
        <button aria-label="На кассу" disabled={!cart.length||checkout} onClick={()=>pay(true)}>
          <img alt="" src={outside('cash')}/>{!!cart.length&&<Check/>}
        </button>
      </div>:<Bill order={order} cart={cart}/>}
    </div>
    <div className="mart-center">
      {checkout?<button aria-label="Касса" className="mart-register" ref={register} onClick={payment} data-paid={paid}>
        <img src={outside('cash')} alt=""/><span>{paid?<Check/>:<img src={outside('coin')} alt=""/>}</span>
      </button>:<Shelf key={index+'-'+page} items={pile} choose={add} correct={correct} progress={cart.length}
        target={seller?customer:basket} extra={seller?basket:customer} disabled={full} audio={audio}/>}
    </div>
    <div className="mart-base">
      {checkout?<>{!paid&&<button className="mart-coin" ref={coin} {...bind(0)} aria-label="Монетка">
        <img src={outside('coin')} alt=""/>
      </button>}{carry&&<img className="mart-hand" src={outside('coin')} style={{left:carry.x,top:carry.y}} alt=""/>}</>:
        <div className="mart-cart">
          <button ref={basket} aria-label="Корзинка" onClick={()=>{if(free&&cart.length)pay(true);else personal()}}>
            <img src={outside('basket')} alt=""/>
          </button>
          <Goods cart={cart} take={seller?undefined:take}/>
        </div>}
    </div>
    <GestureHint show={help} kind="drag" from={coin} target={register} itemSrc={outside('coin')}/>
  </div>;
}
