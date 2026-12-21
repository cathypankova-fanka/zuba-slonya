const key = 'anna.partyCake.v1';
let latest: string | undefined;

export function partyCake() {
  if (latest) return latest;
  try {
    const saved = localStorage.getItem(key);
    if (saved?.startsWith('data:image/png;base64,')) return latest = saved;
  } catch { /* Private browsing can disable storage. */ }
  return '/assets/cake/cakes/pink.webp';
}

async function loadPicture(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

// Freeze the decorated cake before candles are placed. SVG images cannot
// reference external files when drawn on a canvas, so paint toppings last.
export async function keepCake(svg: SVGSVGElement) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.removeAttribute('style');
  copy.removeAttribute('class');
  copy.setAttribute('width', '400');
  copy.setAttribute('height', '380');
  const sponge=copy.querySelector<SVGImageElement>('image[data-sponge]');
  if(sponge){
    const picture=await loadPicture(sponge.href.baseVal);
    const layer=document.createElement('canvas');
    layer.width=320;layer.height=270;
    layer.getContext('2d')?.drawImage(picture,0,0,320,270);
    sponge.setAttribute('href',layer.toDataURL());
  }
  const berries = Array.from(copy.querySelectorAll<SVGImageElement>('image:not([data-sponge])'));
  berries.forEach(node => node.remove());
  const source = new XMLSerializer().serializeToString(copy);
  const [base, ...pictures] = await Promise.all([
    loadPicture('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source)),
    ...berries.map(node => loadPicture(node.href.baseVal)),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = 352;
  canvas.height = 310;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.translate(-24, -70);
  ctx.drawImage(base, 0, 0);
  berries.forEach((node, i) => ctx.drawImage(pictures[i], node.x.baseVal.value, node.y.baseVal.value,
    node.width.baseVal.value, node.height.baseVal.value));
  latest = canvas.toDataURL();
  try { localStorage.setItem(key, latest); } catch { /* Keep it for this session. */ }
}
