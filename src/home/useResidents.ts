import {useLayoutEffect,useRef,useState,type RefObject} from 'react';
import {isGuest,type Spot} from './collection';
import type {Cabinet} from './lifeData';

type Trip={id:string;target?:string;action:string;prop:string;key:number};
const stops:Record<string,string>={
  sofa:'sit',bed:'sleep',chair:'sit',seat:'sit',tea:'sip',teapot:'sip',oven:'cook',books:'read',piano:'music',
  jump:'jump',slide:'slide',tree:'grow',boat:'sail',sand:'build',buffet:'sip',records:'dance',disco:'dance',
  mirror:'shine',fish:'fish',drum:'music',guitar:'music',plant:'grow',table:'read',tent:'sit',fir:'shine',
};
const plans=[
  ['sofa','plant','chair'],['bed','closet','moon'],['tea','oven','seat'],['tree','can','post'],
  ['jump','slide','duck'],['boat','sand','pail'],['records','buffet','pinata'],
];
const locals:Record<string,string>={closet:'dress',moon:'sleep',can:'grow',post:'wave',duck:'jump',pail:'build',pinata:'jump'};
const items:Record<string,string>={
  sit:'play/book',sleep:'play/moon',sip:'play/cup',cook:'play/whisk',grow:'play/watering_can',build:'play/shovel',
  dance:'accessories/music_note',wave:'play/heart',music:'accessories/music_note',fish:'accessories/fish',
};

// Walking is temporary. Keep the saved anchor, inventory, and undo stack untouched.
// Pause the actual animation on contact so the hit target stays under the finger.
export function useResidents(stage:RefObject<HTMLDivElement|null>,spots:Spot[],room:number,zone:number,
  station:Cabinet,blocked:boolean){
  const [trip,doing]=useState<Trip|null>(null);
  const pause=useRef(false);
  pause.current=blocked;
  const signature=spots.map(s=>[s.id,s.x,s.y,s.holds].join(':')).join('|');
  useLayoutEffect(()=>{
    doing(null);
    const field=stage.current;
    const friends=spots.filter(s=>isGuest(s.id));
    if(!field||!friends.length)return;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const contacts=new Set<number>();
    let path:Animation|undefined;
    let actor:HTMLElement|undefined;
    let plan:Trip|undefined;
    let index=0,arrived=false;
    let freeAt=performance.now()+2400;
    const hold=(e:PointerEvent)=>{contacts.add(e.pointerId);path?.pause()};
    const release=(e:PointerEvent)=>{
      contacts.delete(e.pointerId);
      freeAt=performance.now()+1100;
    };
    const reset=()=>{contacts.clear();path?.pause();freeAt=performance.now()+1500};
    const clear=()=>{
      path?.cancel();path=undefined;
      if(actor){delete actor.dataset.strolling;delete actor.dataset.direction}
      actor=undefined;plan=undefined;arrived=false;
    };
    function start(){
      const friend=friends[index%friends.length],round=Math.floor(index/friends.length);
      const priorities=plans[room]??[];
      const targets=spots.filter(s=>stops[s.id]||locals[s.id]).sort((a,b)=>
        (priorities.indexOf(a.id)+1||30)-(priorities.indexOf(b.id)+1||30));
      const goal=(!zone||round%3===2)&&targets.length?targets[round%targets.length]:undefined;
      const action=goal?stops[goal.id]??locals[goal.id]:station.action;
      const prop=items[action]?'/assets/items/'+items[action]+'.webp':station.contents[round%4].src;
      const person=field!.querySelector<HTMLElement>('[data-object="'+friend.id+'"]');
      if(!person)return;
      const sign=friend.x<50?1:-1;
      const seated=['sit','sleep','jump','slide','sail'].includes(action);
      let x=goal?goal.x+(seated?0:goal.x<50?18:-18):50+sign*(round%2?13:5);
      let y=goal?goal.y-(seated?7:-5):round%2?82:75;
      if(!goal&&Math.abs(friend.x-x)<12)x=friend.x<50?70:30;
      x=Math.max(14,Math.min(86,x));y=Math.min(92,Math.max(58,y));
      for(const other of friends)if(friend!==other&&Math.abs(x-other.x)<15&&Math.abs(y-other.y)<14){
        x=other.x<50?other.x+19:other.x-19;
      }
      const dx=x-friend.x,dy=y-friend.y;
      const at=(k:number)=>'translate('+dx*k+'cqw,'+dy*k+'cqh)';
      actor=person;
      actor.dataset.strolling='out';
      actor.dataset.direction=dx>0?'right':'left';
      plan={id:friend.id,target:goal?.id,action,prop,key:performance.now()};
      path=actor.animate([
        {transform:at(0),offset:0,easing:'ease-in-out'},
        {transform:at(1),offset:.32},{transform:at(1),offset:.68,easing:'ease-in-out'},
        {transform:at(0),offset:1}
      ],{duration:5900,fill:'both'});
      index++;
    }
    const tick=window.setInterval(()=>{
      if(reduce.matches){
        if(path){clear();doing(null)}
        return;
      }
      if(document.hidden||pause.current||contacts.size||performance.now()<freeAt){path?.pause();return}
      if(!path){start();return}
      if(path.playState==='paused')path.play();
      const elapsed=Number(path.currentTime);
      if(!actor||!plan)return;
      if(elapsed>=5890){clear();doing(null);freeAt=performance.now()+1350;return}
      if(!arrived&&elapsed>=1850){
        arrived=true;actor.dataset.strolling='stop';doing(plan);
      }else if(arrived&&elapsed>3990&&actor.dataset.strolling==='stop'){
        actor.dataset.strolling='back';
        actor.dataset.direction=actor.dataset.direction==='left'?'right':'left';doing(null);
      }
    },100);
    window.addEventListener('pointerdown',hold,true);
    window.addEventListener('pointerup',release,true);
    window.addEventListener('pointercancel',release,true);
    window.addEventListener('blur',reset);
    document.addEventListener('visibilitychange',reset);
    return ()=>{
      clearInterval(tick);clear();
      window.removeEventListener('pointerdown',hold,true);
      window.removeEventListener('pointerup',release,true);
      window.removeEventListener('pointercancel',release,true);
      window.removeEventListener('blur',reset);
      document.removeEventListener('visibilitychange',reset);
    };
  },[room,zone,signature,station,stage]);
  return trip;
}
