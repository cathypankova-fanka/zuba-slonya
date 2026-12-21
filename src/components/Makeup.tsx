import React from 'react';
import { StampPreviewIcon } from './StampPreviewIcon';

export const brushes=['lip','shadow','blush','brush','heart','star','flower','butterfly'] as const;
export type Point=[number,number];
export type Mark={tool:typeof brushes[number];color:string;points:Point[];mirror?:boolean};

// All coordinates use the doll's 400 × 600 viewBox.
export const features=[
  {mouth:214,low:253,width:26,lid:169,eye:164},
  {mouth:214,low:250,width:23,lid:159,eye:161},
  {mouth:226,low:251,width:21,lid:176,eye:162},
  {mouth:219,low:251,width:15,lid:170,eye:162},
];
export function MakeupIcon({tool,color}:Pick<Mark,'tool'|'color'>){
  const uid=React.useId().replace(/:/g,'');
  if(tool!=='lip'&&tool!=='shadow'&&tool!=='brush'&&tool!=='blush')
    return <StampPreviewIcon stampId={tool} color={color} className="w-full h-full"/>;
  return <svg viewBox="0 0 80 80" width="100%" height="100%">
    <defs>
      <linearGradient id={uid}><stop stopColor="#ae496a"/><stop offset=".25" stopColor="#ffdeee"/><stop offset=".53" stopColor="#fe85ad"/><stop offset="1" stopColor="#aa2866"/></linearGradient>
      <linearGradient id={uid+'g'}><stop stopColor="#d9841c"/><stop offset=".32" stopColor="#fffcc2"/><stop offset=".62" stopColor="#ffcf4b"/><stop offset="1" stopColor="#ac560d"/></linearGradient>
      <radialGradient id={uid+'c'} cx=".35" cy=".2" r=".8"><stop stopColor="#fff"/><stop offset=".54" stopColor={color}/><stop offset="1" stopColor="#862664"/></radialGradient>
    </defs>
    <g transform="rotate(32 40 40)">
      {tool==='lip'?<>
        <path d="M30 35V9Q31 -3 50 17V35Z" fill={color} stroke="#8d255e" strokeWidth="1.5"/>
        <path d="M34 10L45 18M34 16V28" stroke="white" opacity=".55" strokeLinecap="round" strokeWidth="3"/>
        <rect x="28" y="28" width="24" height="23" rx="3" fill={`url(#${uid}g)`}/>
        <rect x="24" y="41" width="32" height="34" rx="5" fill={`url(#${uid})`}/>
        <rect x="24" y="44" width="32" height="5" fill="#ffdb78"/>
        <path d="M40 68L31 59Q31 51 40 56Q49 51 49 59Z" fill="#fff1bc"/>
      </>:<>
        <rect x="33" y="28" width="14" height="48" rx="7" fill={`url(#${uid})`}/>
        <path d={tool==='blush'?'M28 34Q-3 1 40 3Q83 1 52 34Z':tool==='shadow'?'M34 34C4 -5 76 -5 46 34Z':'M33 34Q17 22 44 2Q44 14 51 20Q54 31 46 34Z'} fill={`url(#${uid}c)`}/>
        <path d={tool==='blush'?'M27 30H53L47 46H33Z':'M31 30H49L47 46H33Z'} fill={`url(#${uid}g)`}/>
      </>}
    </g>
  </svg>;
}

export function PaintLayer({marks,id}:{marks:Mark[];id:number}){
  const uid=React.useId().replace(/:/g,'');
  const {mouth,low,width:w,lid,eye}=features[id];
  const lips=`M${200-w} ${mouth} Q200 ${mouth+6} ${200+w} ${mouth} C${200+w*.69} ${low+10} ${200-w*.69} ${low+10} ${200-w} ${mouth}Z`;
  return <g pointerEvents="none">
    <defs>
      <radialGradient id={uid}><stop stopColor="white" stopOpacity=".84"/><stop offset="1" stopColor="white" stopOpacity="0"/></radialGradient>
      <mask id={uid+'fade'}><circle r="27" fill={`url(#${uid})`}/></mask>
      <clipPath id={uid+'lip'}>
        <path fillRule="evenodd" clipRule="evenodd" d={lips+` M${200-w+3} ${mouth+4} Q200 ${mouth+9} ${200+w-3} ${mouth+4} C${200+w*.59} ${low+3} ${200-w*.59} ${low+3} ${200-w+3} ${mouth+4}Z`}/>
      </clipPath>
      <clipPath id={uid+'shadow'}>
        {[false,true].map(flip=><path key={String(flip)} transform={flip?'translate(400 0) scale(-1 1)':undefined}
          d={`M${eye-27} ${lid+6}q22 -31 48 4q-24 -20 -42 4Z`}/>)}
      </clipPath>
    </defs>
    {marks.map(({tool,color,points,mirror},i)=>{
      const [x,y]=points[0];
      const soft=tool==='shadow'||tool==='lip';
      const ink=soft||tool==='brush'?
        <polyline points={[[x-.1,y],...points].join(' ')} clipPath={soft?`url(#${uid}${tool})`:undefined}
          opacity={tool==='shadow'?.76:1} fill="none" stroke={color} strokeWidth={soft?40:5} strokeLinecap="round" strokeLinejoin="round"/>:
        tool==='blush'?<g opacity=".79">{points.map(([a,b],k)=><g key={k} transform={`translate(${a} ${b}) scale(1 .73)`}>
          <circle r="27" fill={color} mask={`url(#${uid}fade)`}/></g>)}</g>:
        <svg x={x-17} y={y-17} width="34" height="34"><StampPreviewIcon stampId={tool} color={color} className="w-full h-full"/></svg>;
      return <g key={i}>{ink}{mirror&&<g transform="translate(400 0) scale(-1 1)">{ink}</g>}</g>;
    })}
  </g>;
}
