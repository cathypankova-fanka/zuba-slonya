import type { AllGameMode } from '../data/kitchenData';
type Place = AllGameMode|'castle';
// Each WebP contains nine scenes in reading order.
const covers:Place[][]=[
  ['pizza','cake','icecream','pancakes','cookies','fruitart','milkshake','drinks','skewers'],
  ['castle','wardrobe','lift','face','birthday','weather','coloring','tshirt','music'],
  ['burger','pasta','soup','sandwich','popcorn','picnic','letters','numbers','emotions'],
  ['house','wash','doctor','feed','bedtime','garden','laundry','phone','tv'],
  ['train','delivery','shoplist','shopheroes','shadow','coins','fishing','rain','simon'],
  ['puzzle','memory','bubbles','popit','marble','dice','bigsmall','domino','straws'],
];

export function previewStyle(mode:Place) {
  if(mode==='tools')return {backgroundImage:"url('/assets/workshop/toolbox.webp')",backgroundSize:'contain',backgroundPosition:'center',backgroundRepeat:'no-repeat'};
  if(mode==='fir')return {backgroundImage:"url('/assets/fir/fir.webp'),url('/assets/fir/room.webp')",backgroundSize:'contain,cover',backgroundPosition:'center',backgroundRepeat:'no-repeat'};
  if(mode==='face')return {backgroundImage:"url('/assets/previews/beauty.webp')",backgroundSize:'cover',backgroundPosition:'center'};
  const sheet=covers.findIndex(row=>row.includes(mode));
  if(sheet<0)return;
  const i=covers[sheet].indexOf(mode);
  return {
    backgroundImage:`url(${`/assets/previews/${sheet}.webp`})`,
    backgroundPosition:`${(i%3)*50}% ${Math.floor(i/3)*50}%`,
    backgroundSize:'300% 300%'
  };
}
