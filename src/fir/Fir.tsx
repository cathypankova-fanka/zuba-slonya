import React from 'react';
import {PrincessDoll} from '../components/PrincessDoll';
import {currentTree,emptyTree,slots,topper,toys,winter,type Toy,type Tree} from './tree';
import './fir.css';

const strands=[
  ['#ffd84a','#fff3ba','#ff9938'],
  ['#ff428a','#4ee5ff','#fff459','#ae7aff','#42ffb2'],
  ['#75faff','#ffffff','#5c9aff'],
  ['#ffa1ee','#ff4281','#fff4ba'],
];
export const garlands=['Золотые огоньки','Разноцветные огоньки','Ледяные огоньки','Розовые огоньки'];
export function Lights({id,lit,sample=false}:{id:number;lit:boolean;sample?:boolean}){
  const colors=strands[id];
  const arcs=sample?[[50,9]]:[[18,23],[27,38],[33,54],[41,69],[46,85]];
  return <svg className="fir-wire" viewBox={sample?'0 0 100 44':'0 0 100 138'} preserveAspectRatio="none" data-lit={lit}>
    {arcs.map(([r,y],row)=>{
      const left=50-r,right=50+r,rise=sample?18:7,tilt=sample?0:row%2?7:-7;
      const n=sample?5:3+row*2;
      return <g key={row}>
        <path d={'M'+left+' '+y+'q'+r+' '+(rise*2+tilt/2)+' '+(2*r)+' '+tilt} stroke="#b88a35" strokeWidth={sample?3:.84} fill="none"/>
        {Array.from({length:n},(_,i)=>{
          const t=(i+.45)/(n-.1);
          const light=colors[(row+i)%colors.length];
          return <g key={i} style={{color:light,animationDelay:-(row+i)*.37+'s'}}
            transform={'translate('+(left+t*r*2)+' '+(y+tilt*t+rise*4*t*(1-t))+') scale('+(sample?3.8:1)+')'}>
            <circle r="1.75" fill={light} stroke="#ffedac" strokeWidth=".42"/>
            <circle cx="-.38" cy="-.55" r=".75" fill="white"/>
          </g>;
        })}
      </g>;
    })}
  </svg>;
}

export function position(i:number){return {left:slots[i][0]+'%',top:slots[i][1]+'%'}}
type Props={
  tree?:Tree;
  hidden?:number;
  aim?:number;
  swing?:number;
  bind?:(slot:number)=>React.ButtonHTMLAttributes<HTMLButtonElement>;
};
export function Fir({tree=currentTree(),hidden=-1,aim=-1,swing=-1,bind}:Props){
  return <span className="fir-picture" data-lit={tree.lights}>
    <img alt="" className="fir-pine" src={winter('fir')} draggable={false}/>
    {tree.lights&&<Lights id={tree.garland} lit/>}
    {tree.branches.map((toy,i)=>{
      if(!toy)return null;
      const image=<img src={winter(toy)} alt="" draggable={false}/>;
      const props={className:'fir-bauble',style:position(i),'data-top':topper(toy),'data-swing':i===swing,'data-hidden':i===hidden};
      return bind?<button key={i} aria-label={'На ёлке — '+toys[toy]} data-slot={i} {...props} {...bind(i)}>{image}</button>:
        <span key={i} {...props}>{image}</span>;
    })}
    {aim!==-1&&<i className="fir-aim" style={position(aim)}/>}
  </span>;
}

const cover=emptyTree();
cover.lights=true;cover.garland=1;
(['star','red','gold','rose','violet','heart','blue','gold','red','rose','gold'] as Toy[]).forEach((id,i)=>{cover.branches[i]=id});
export function FirPreview(){
  return <span className="fir-cover">
    <span><Fir tree={cover}/></span>
    <span><PrincessDoll closeup id={0} outfit={{dress:0,shoes:0,jewel:3}}/></span>
    <img alt="" src={winter('bunny')}/>
  </span>;
}
