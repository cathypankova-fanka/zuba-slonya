export type HelperId = 'zuba' | 'slonya';
const key = 'anna.helper.v1';
function readHelper(): HelperId | null {
  try {
    const saved = localStorage.getItem(key);
    if (saved === 'slonya' || saved === 'zuba') return saved;
  } catch { /* The current session still works without storage. */ }
  return null;
}
let activeHelper = readHelper();
export const hasChosenHelper = () => activeHelper !== null;
export const getActiveHelper = (): HelperId => activeHelper ?? 'zuba';
export function setActiveHelper(h: HelperId){
  activeHelper = h;
  try { localStorage.setItem(key,h); } catch { /* session only */ }
}
