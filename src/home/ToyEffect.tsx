import React from 'react';
import {thing} from './lifeData';
import './toys.css';

const activities:Record<string,string>={
  tv:'show',plant:'grow',clock:'tick',moon:'shine',lamp:'shine',rainbow:'shine',
  fish:'bubble',whale:'bubble',shake:'bubble',tea:'steam',teapot:'steam',mixer:'mix',
  drum:'sound',piano:'sound',guitar:'sound',note:'sound',horn:'sound',earphones:'sound',bell:'sound',
  train:'drive',tractor:'drive',bus:'drive',car:'drive',bike:'drive',wagon:'drive',
  plane:'fly',rocket:'fly',heli:'fly',ufo:'fly',air:'fly',hot_air_balloon:'fly',balloon:'fly',
  soccer_ball:'bounce',ball:'bounce',hammer:'tap',drill:'tap',driver:'tap',
};
export const toyAction=(id:string)=>activities[thing.get(id)?.token??id];
const channels=['slonya','zuba','hihi','oi'];
const flowers=['daisy','tulip','sunflower'];

export function ToyEffect({id,level=0,active}:{id:string;level?:number;active:boolean}){
  const action=toyAction(id);
  if(action==='show'&&level)return <span className="toy-screen" aria-hidden>
    <img alt="" src={'/assets/princess/helpers/'+channels[level-1]+'.webp'}/>
  </span>;
  if(action==='grow')return <span className="toy-garden" aria-hidden>
    {flowers.slice(0,level).map((name,i)=><img key={i} alt="" src={'/assets/items/play/'+name+'.webp'}/>)}
    {active&&<img className="toy-can" src="/assets/items/play/watering_can.webp" alt=""/>}
  </span>;
  if(!active)return null;
  if(action==='tick'||action==='shine'||action==='mix')return <span className={'toy-'+action} aria-hidden/>;
  if(['bubble','sound','steam'].includes(action))return <span className="toy-puffs" data-puffs={action} aria-hidden>
    {[0,1,2,3,4].map(i=><i key={i} style={{'--n':i,animationDelay:i*.16+'s'} as React.CSSProperties}>
      {action==='sound'&&<img alt="" src="/assets/items/accessories/music_note.webp"/>}
    </i>)}
  </span>;
  return null;
}
