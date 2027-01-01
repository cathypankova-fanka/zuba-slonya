import { useEffect } from 'react';
import { soundEngine } from './soundEngine';
import { isVoicePlaying, watchVoice } from './voice';

// Whole MP3s come from the PWA precache. Keep only the current song decoded.
// A Web Audio gain works on mobile Safari even when media element volume is fixed.
const tracks = ['/assets/music/sunlit-town-1.mp3', '/assets/music/sunlit-town-0.mp3'];
const key = 'anna.music.level.v1';
export type MusicLevel = 0 | 1 | 2;
const volumes = [0, .14, .24];

function readLevel(): MusicLevel {
  try {
    const value = localStorage.getItem(key);
    if (value === '0' || value === '2') return Number(value) as MusicLevel;
  } catch { /* Session only */ }
  return 1;
}

let level = readLevel();
let mixer: GainNode | null = null;
let song: AudioBuffer | null = null;
let source: AudioBufferSourceNode | null = null;
let request: AbortController | null = null;
let index = 0;
let offset = 0;
let started = 0;
let failures = 0;
let active = false;
let visible = false;
let breaks = 0;

function updateVolume() {
  if (!mixer) return;
  const duck = isVoicePlaying();
  mixer.gain.setTargetAtTime(volumes[level] * (duck ? .22 : 1), mixer.context.currentTime, duck ? .035 : .32);
}

function pause() {
  if (!source) return;
  const t = source.context.currentTime;
  offset += t - started;
  source.onended = null;
  source.stop();
  source.disconnect();
  source = null;
}

function advance() {
  pause();
  request?.abort();
  request = null;
  index = (index + 1) % tracks.length;
  offset = 0;
  song = null;
  sync();
}

async function load(ctx: BaseAudioContext) {
  const job = new AbortController();
  request = job;
  try {
    const r = await fetch(tracks[index], { signal: job.signal });
    if (!r.ok) throw new Error(String(r.status));
    const buffer = await ctx.decodeAudioData(await r.arrayBuffer());
    if (request !== job) return;
    song = buffer;
    failures = 0;
    request = null;
    sync();
  } catch {
    if (request !== job) return;
    request = null;
    // A missing song must not block play or cause an endless offline retry.
    failures++;
    advance();
  }
}

function sync() {
  if (!active || !visible || !level || breaks) {
    pause();
    return;
  }
  if (!mixer || request || source || failures >= tracks.length) return;
  const ctx = mixer.context;
  if (!song) { void load(ctx); return; }
  const left = song.duration - offset;
  if (left < .1) { advance(); return; }
  const node = ctx.createBufferSource();
  node.buffer = song;
  const fade = ctx.createGain();
  started = ctx.currentTime;
  fade.gain.setValueAtTime(0, started);
  fade.gain.linearRampToValueAtTime(1, started + Math.min(offset ? .35 : 1.3, left / 3));
  fade.gain.setValueAtTime(1, started + left - Math.min(2, left / 3));
  fade.gain.linearRampToValueAtTime(0, started + left);
  node.connect(fade).connect(mixer);
  source = node;
  node.onended = () => { if (node === source) { source = null; advance(); } };
  node.start(started, offset);
}

function unlock() {
  if (!level || !visible || mixer?.context.state === 'running') return;
  const ctx = soundEngine.ensureContext();
  if (!ctx) return;
  if (!mixer) {
    mixer = ctx.createGain();
    mixer.gain.value = 0;
    mixer.connect(ctx.destination);
    updateVolume();
  }
  sync();
}

export const musicLevel = () => level;
export function setMusicLevel(value: MusicLevel) {
  level = value;
  try { localStorage.setItem(key, String(value)); } catch { /* Session only */ }
  failures = 0;
  unlock();
  updateVolume();
  sync();
}

export function nextSong() {
  failures = 0;
  advance();
  if (!level) setMusicLevel(1);
}

// The runway and microphone can take a break without changing the saved setting.
export function useMusicBreak(needed: boolean) {
  useEffect(() => {
    if (!needed) return;
    breaks++;
    sync();
    return () => { breaks--; sync(); };
  }, [needed]);
}

export function useBackgroundMusic(allowed: boolean) {
  useEffect(() => { active = allowed; sync(); }, [allowed]);
  useEffect(() => {
    const unwatch = watchVoice(updateVolume);
    const hide = () => { visible = false; pause(); };
    const show = () => {
      visible = !document.hidden;
      if (visible && mixer) unlock();
      sync();
    };
    const retry = () => { failures = 0; sync(); };
    show();
    const events = ['pointerdown', 'touchend', 'click', 'keydown'];
    events.forEach(e => window.addEventListener(e, unlock, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', show);
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', show);
    window.addEventListener('online', retry);
    return () => {
      hide();
      unwatch();
      request?.abort();
      request = null;
      events.forEach(e => window.removeEventListener(e, unlock, true));
      document.removeEventListener('visibilitychange', show);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', show);
      window.removeEventListener('online', retry);
    };
  }, []);
}
