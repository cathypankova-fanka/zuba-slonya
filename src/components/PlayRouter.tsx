import type { AllGameMode } from '../data/kitchenData';
import type { Ride } from './RoyalLift';
import { WardrobeGame } from './WardrobeGame';
import React from 'react';
import { CharacterItem } from '../data/characters';
import { PlayMode } from '../data/kitchenData';
import { MilkshakeMission } from './MilkshakeMission';
import { PancakesMission } from './PancakesMission';
import { CookiesMission } from './CookiesMission';
import { PopcornMission } from './PopcornMission';
import { SkewersMission } from './SkewersMission';
import { PicnicMission } from './PicnicMission';
import { BedtimeMission } from './BedtimeMission';
import { DoctorMission } from './DoctorMission';
import { GardenMission } from './GardenMission';
import { LaundryMission } from './LaundryMission';
import { PopitGame } from './PopitGame';
import { PhoneGame } from './PhoneGame';
import { TraceGame } from './TraceGame';
import { FaceMission } from './FaceMission';
import { TShirtMission } from './TShirtMission';
import { BathMission } from './BathMission';
import { ShopMission } from './ShopMission';
import { MusicGame } from './MusicGame';
import { AnnaHome } from '../home/AnnaHome';
import { TreeGame } from '../fir/TreeGame';
import { BirthdayMission } from './BirthdayMission';
import { PastaMission } from './PastaMission';
import { BurgerMission } from './BurgerMission';
import { Workshop } from './Workshop';
import { StrawGame } from './StrawGame';
import { DominoGame } from './DominoGame';
import { MarbleRun } from './MarbleRun';
import { FruitArtMission } from './FruitArtMission';
import { CoinShopGame } from './CoinShopGame';
import { FishingGame } from './FishingGame';
import { LiftGame } from './LiftGame';
import { TrainGame } from './TrainGame';
import { ShopListGame } from './ShopListGame';
import type { Good } from '../data/shopGoods';
import { DeliveryGame } from './DeliveryGame';
import { DiceGame } from './DiceGame';
import { RainMission } from './RainMission';
import { FriendVisit } from './PlayKit';

/** Старые режимы, переделанные в пошаговые миссии. */
export const REMADE_MODES: string[] = ['face', 'tshirt', 'wash', 'shadow'];

/** Маршрутизатор новых мини-игр. */
export const PlayRouter: React.FC<{ mode: PlayMode | string; character: CharacterItem; soundEnabled: boolean; openPictures?:boolean;
  travel:(mode:'train'|'house'|'shoplist'|'shopheroes'|'delivery')=>void; visit:(room:number)=>void; fromHouse:(mode:AllGameMode,guest?:CharacterItem)=>void; invite:(hero:CharacterItem,mode:AllGameMode)=>void; ride:Ride|null; onSelect:(model:number)=>void; onRide:(model:number)=>void }> = ({ mode, character, soundEnabled, ride, onSelect, onRide,invite,visit,travel,fromHouse,openPictures }) => {
  const p = { character, soundEnabled };
  const [page,showPage]=React.useState<string>();
  const [shipment,send]=React.useState<Good[]>([]);
  // Keep the paid order only for the direct trip from the checkout.
  React.useEffect(()=>{if(mode!=='delivery')send(prev=>prev.length?[]:prev)},[mode]);
  switch (mode) {
    case 'wardrobe': return <WardrobeGame soundEnabled={soundEnabled} initialModel={ride?.model} onSelect={onSelect} onRide={onRide}
      start={ride?.floor === 6 ? 'salon' : ride?.floor === 9 ? 'parade' : undefined}/>;
    case 'milkshake': return <MilkshakeMission {...p} />;
    case 'pancakes': return <PancakesMission {...p} />;
    case 'cookies': return <CookiesMission {...p} />;
    case 'popcorn': return <PopcornMission {...p} />;
    case 'skewers': return <SkewersMission {...p} />;
    case 'picnic': return <PicnicMission {...p} />;
    case 'bedtime': return <FriendVisit initial={character} soundEnabled={soundEnabled}>{(f, nr) => <BedtimeMission character={f} soundEnabled={soundEnabled} onNewRound={nr} />}</FriendVisit>;
    case 'doctor': return <DoctorMission {...p} />;
    case 'garden': return <GardenMission {...p} />;
    case 'laundry': return <LaundryMission {...p} />;
    case 'popit': return <PopitGame soundEnabled={soundEnabled} />;
    case 'phone': return <PhoneGame {...p} invite={invite} home={()=>travel('house')}/>;
    case 'numbers': return <TraceGame initial={page} key="n" kind="numbers" {...p} home={()=>travel('house')} />;
    case 'letters': return <TraceGame initial={page} key="l" kind="letters" {...p} home={()=>travel('house')} />;
    case 'music': return <MusicGame {...p} />;
    case 'house': return <AnnaHome {...p} play={(next,guest,id)=>{showPage(id);fromHouse(next,guest)}} openPictures={openPictures}/>;
    case 'fir': return <TreeGame audio={soundEnabled} home={()=>travel('house')}/>;
    case 'birthday': return <BirthdayMission {...p} home={()=>travel('house')}/>;
    case 'pasta': return <PastaMission {...p} />;
    case 'burger': return <BurgerMission {...p} />;
    case 'assembly': case 'tools': return <Workshop rideTrain={()=>travel('train')} visit={visit} key={mode} mode={mode} {...p}/>;
    case 'straws': return <StrawGame {...p} />;
    case 'domino': return <DominoGame {...p} />;
    case 'marble': return <MarbleRun {...p} />;
    case 'fruitart': return <FruitArtMission {...p} />;
    case 'coins': return <CoinShopGame {...p} />;
    case 'fishing': return <FishingGame {...p} />;
    case 'lift': return <LiftGame {...p} onRide={()=>onRide(0)} />;
    case 'train': return <TrainGame home={()=>travel('house')} {...p} />;
    case 'dice': return <DiceGame {...p} />;
    case 'shoplist': case 'shopheroes': return <ShopListGame {...p} key={mode} seller={mode==='shopheroes'}
      travel={travel} ship={goods=>{send(goods);travel('delivery')}}/>;
    case 'delivery': return <DeliveryGame {...p} shipment={shipment} travel={travel}/>;
    case 'rain': return <RainMission {...p} />;
    case 'shadow': return <ShopMission {...p} />;
    case 'face': return <FaceMission {...p} />;
    case 'makeup': return <WardrobeGame start="salon" soundEnabled={soundEnabled} onSelect={onSelect} onRide={onRide}/>;
    case 'tshirt': return <TShirtMission {...p} />;
    case 'wash': return <FriendVisit initial={character} soundEnabled={soundEnabled}>{(f, nr) => <BathMission character={f} soundEnabled={soundEnabled} onNewRound={nr} />}</FriendVisit>;
    default: return null;
  }
};
