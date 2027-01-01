import React, { useRef, useState } from 'react';
import { Music2, Music4, SkipForward, Volume1, Volume2, VolumeX, X } from 'lucide-react';
import { musicLevel, nextSong, setMusicLevel } from '../utils/backgroundMusic';

const choices = [
  [VolumeX, 'Выключить музыку'],
  [Volume1, 'Тихая музыка'],
  [Volume2, 'Музыка погромче'],
] as const;

export function TownMusic() {
  const panel = useRef<HTMLDialogElement>(null);
  const [level, setLevel] = useState(musicLevel);
  return <>
    <button className="town-music" aria-label="Фоновая музыка" aria-haspopup="dialog"
      data-muted={!level} onClick={() => panel.current?.showModal()}>
      {level ? <Music4/> : <VolumeX/>}
    </button>
    <dialog ref={panel} className="town-radio" aria-label="Громкость музыки"
      onClick={e => { if (e.target === e.currentTarget) panel.current?.close(); }}>
      <div>
        <Music2 className="town-radio-note"/>
        <button className="town-round town-radio-close" aria-label="Закрыть" onClick={() => panel.current?.close()}><X/></button>
        {choices.map(([Icon, name], i) =>
          <button key={name} className="town-round" aria-label={name} aria-pressed={i === level}
            onClick={() => { setMusicLevel(i as 0|1|2); setLevel(musicLevel()); }}><Icon/></button>
        )}
        <button className="town-round town-skip" aria-label="Следующая мелодия"
          onClick={() => { nextSong(); setLevel(musicLevel()); }}><SkipForward fill="currentColor"/></button>
      </div>
    </dialog>
  </>;
}
