import React from 'react';
import { COLOR_HEX, goodById, GOODS, type Good, type GoodColor, type GoodKind } from '../data/shopGoods';
import { shuffle } from './PlayKit';

const SHELF=9;
export type Clue = { type: 'color'; v: GoodColor } | { type: 'kind'; v: Exclude<GoodKind, 'food'> };

export const fits = (g: Good, c: Clue) => (c.type === 'color' ? g.color === c.v : g.kind === c.v);


const ALL_CLUES: Clue[] = [
  ...(['red', 'yellow', 'green', 'orange', 'brown', 'blue', 'pink'] as GoodColor[]).map((v) => ({ type: 'color' as const, v })),
  ...(['fruit', 'veg', 'sweet', 'toy'] as const).map((v) => ({ type: 'kind' as const, v })),
];

export function makeRound(prev?: Clue): { clue: Clue; shelf: Good[] } {
  const clues = shuffle(ALL_CLUES.filter((c) => !prev || c.type !== prev.type || c.v !== prev.v)
    .filter((c) => GOODS.filter((g) => fits(g, c)).length >= 3));
  const clue = clues[0];
  const yes = shuffle(GOODS.filter((g) => fits(g, clue))).slice(0, 3);
  const no = shuffle(GOODS.filter((g) => !fits(g, clue))).slice(0, SHELF - yes.length);
  return { clue, shelf: shuffle([...yes, ...no]) };
}


const examples={fruit:['apple','banana'],veg:['tomato','lettuce'],sweet:['donut','lollipop'],toy:['car','teddy']};
export function ClueBubble({clue}:{clue:Clue}){
  return <div className="mart-clue" data-clue={clue.v}>
    {clue.type==='color'?<span style={{backgroundColor:COLOR_HEX[clue.v]}}/>:examples[clue.v].map(id=>
      <img alt="" key={id} src={goodById(id).src}/>)}
  </div>;
}
