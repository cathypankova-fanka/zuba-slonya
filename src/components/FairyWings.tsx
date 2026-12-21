import React from 'react';

const palettes=[
  ['#fff8bc','#ff7ea9','#bb418b'],['#cdfbff','#52d8ff','#4372cf'],
  ['#fff7fd','#c69bff','#8340c1'],['#fffbd1','#ffd453','#ed7534'],
  ['#daffec','#34e4c1','#178ead'],
];

export function FairyWings({id}:{id:number}){
  const key=React.useId().replace(/:/g,'');
  if(!palettes[id])return null;
  const [light,mid,edge]=palettes[id];
  const tip=[
    'M191 163C60 161 10 82 10 12Q126 0 191 163Z',
    'M191 163Q106 147 21 135L63 119L6 78L68 83L35 11Q155 64 191 163Z',
    'M191 163Q-36 145 22 51Q41 23 84 57Q83 -16 133 20Q166 43 191 163Z',
    'M191 163Q33 154 12 96Q1 73 43 89Q-8 43 67 60Q36 9 54 7Q132 5 191 163Z',
    'M191 163Q53 112 22 6Q155 0 191 163Z'
  ][id];
  return <svg viewBox="0 0 400 270" width="100%" height="100%" aria-hidden>
    <defs>
      <linearGradient id={key} x2=".8" y2="1">
        <stop stopColor={light}/><stop offset=".5" stopColor={mid}/><stop offset="1" stopColor={edge}/>
      </linearGradient>
    </defs>
    {[false,true].map(flip=><g key={String(flip)} transform={flip?'translate(400 0) scale(-1 1)':undefined}>
      <g fill={`url(#${key})`} stroke={edge} strokeWidth="4" strokeLinejoin="round">
        <path d="M197 147C-11 110 6 299 107 255Q145 235 197 147Z"/>
        <path d={tip}/>
      </g>
      <path d="M177 152Q112 95 73 68M167 146Q118 123 67 118M167 163Q107 180 81 228" stroke={light} strokeWidth="5" strokeLinecap="round" fill="none"/>
      {[[89,78,14],[119,116,8],[83,188,12],[113,175,5]].map(([x,y,r])=>
        <path key={x} transform={`translate(${x} ${y}) scale(${r/10})`} fill="white" d="M0 -14Q1 0 12 0Q1 1 0 14Q-1 1 -12 0Q-1 0 0 -14"/>)}
    </g>)}
  </svg>;
}
