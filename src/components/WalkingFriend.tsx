import React from 'react';
import { CHARACTERS } from '../data/characters';
import { emotionUrl } from '../data/emotionAssets';
import { accessory, forecast, wardrobe, type Garment, type Snapshot } from './weatherLooks';

// Frame the head and align the eyes of each original joy portrait. Values are percentages.
const faces:Record<string,number[]> = {
  unicorn:[14,12,72,68,54],bunny:[21,24,58,58,47],dragon:[22,12,55,52,42],
  fox:[13,6,74,75,56],bear:[12,9,76,69,53],owl:[16,13,68,56,48],
  lion:[13,9,74,72,46],frog:[18,11,64,71,42],cat:[14,7,72,68,53],
  baby:[16,5,68,73,57],aunt:[24,11,52,53,43],dad:[24,3,52,78,51],
  mom:[22,15,56,62,57],uncle:[31,9,38,61,51],grandma:[20,6,60,74,48],
  grandpa:[23,4,54,76,47],alex:[23,8,54,65,54],milo:[20,6,60,73,59],
  tim:[23,12,54,59,62],carolina:[20,11,60,68,58],pipa:[27,17,46,45,59],
  letka:[28,12,42,45,56],pyatnysh:[25,23,50,43,54],luchik:[21,19,58,51,60],golubika:[23,7,54,45,58],
};
// In a few laughing poses the head moves higher or closer to the camera.
const smiling:Record<string,number[]> = {
  dad:[25,3,47,70],mom:[29,15,42,66],uncle:[31,8,36,61],
  letka:[30,13,36,44],pyatnysh:[27,10,46,48],luchik:[22,8,56,53],
};

export function Item({item}:{item:Garment}) {
  return <img alt="" src={item.src} draggable={false} style={item.hue ? {filter:'hue-rotate('+item.hue+'deg)'} : undefined}/>;
}

export function WalkingFriend({hero,weather,clothes,laugh=false}:Snapshot & {laugh?:boolean}) {
  const [x,y,w,h] = (laugh && smiling[hero]) || faces[hero];
  const eye = faces[hero][4];
  const src = !laugh && (hero==='letka' || hero==='mom')
    ? CHARACTERS.find(c=>c.id===hero)!.imageSrc : emotionUrl(hero,laugh?'laugh':'joy');
  const [first,second,third] = clothes;
  const rain = weather==='rain';
  const summer = weather==='sun';
  const top = rain ? second : first;
  const layer = (id:string,part:string) => id && <span key={id} className={'outing-'+part} data-item={id}>
    <Item item={wardrobe.get(id)!}/>
  </span>;
  return <span className="outing-doll" data-hero={hero} aria-hidden="true">
    <span className="outing-shadow"/>
    <span className="outing-body">
      <i className="outing-leg"/><i className="outing-leg right"/>
      {rain && layer(first,'boots')}
      <i className="outing-hand"/><i className="outing-hand right"/>
      {top ? layer(top,'top') : <img className="outing-basic" src="/assets/items/play/tshirt.webp" alt=""/>}
      <span className="outing-head">
        {hero==='bunny' && (rain || !second) && <img className="outing-ears" src={accessory('bunny_ears')} alt=""/>}
        <span className="outing-face">
          <img alt="" draggable={false} src={src}
            style={{left:-100*x/w+'%',top:-100*y/h+'%',width:10000/w+'%',height:10000/h+'%'}}/>
        </span>
        {!rain && layer(second,'hat')}
        {summer && third && <span className="outing-eyes" style={{top:eye+'%'}}>{layer(third,'specs')}</span>}
      </span>
      {!summer && !rain && layer(third,'scarf')}
      {rain && layer(third,'umbrella')}
    </span>
  </span>;
}

export function Postcard({photo}:{photo:Snapshot}) {
  return <div className="outing-card" data-sky={photo.weather}>
    <WalkingFriend {...photo}/>
    {forecast[photo.weather].friends.map(id=><img key={id} src={accessory(id)} draggable={false} alt=""/>)}
  </div>;
}
