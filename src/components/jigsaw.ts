// SVG units shared by the board, the tray, the dragged piece and the difficulty previews.
export const side = 600;
export function cutPuzzle(count: number) {
  const cols = Math.ceil(Math.sqrt(count));
  const rows = count / cols;
  const w = side / cols, h = side / rows;
  const r = Math.min(w, h) * .115;
  return Array.from({length: count}, (_, id) => {
    const col = id % cols, row = Math.floor(id / cols);
    const x = col * w, y = row * h;
    const sign = (row + col) % 2 ? -1 : 1;
    // Each shared edge is traversed in reverse by its neighbour, turning the knob into a socket.
    function edge(ax: number, ay: number, bx: number, by: number, dir: number) {
      const end = 'L' + bx + ' ' + by;
      if (!dir) return end;
      const dx = Math.sign(bx - ax), dy = Math.sign(by - ay);
      const p = (t: number, n: number) => [
        (ax + bx) / 2 + r * (dx*t + dy*n*dir),
        (ay + by) / 2 + r * (dy*t - dx*n*dir),
      ].join(' ');
      return 'L' + p(-1,0) +
        'C' + p(-.3,0) + ' ' + p(-.97,.45) + ' ' + p(-.97,1.05) +
        'C' + p(-.97,2.38) + ' ' + p(.97,2.38) + ' ' + p(.97,1.05) +
        'C' + p(.97,.45) + ' ' + p(.3,0) + ' ' + p(1,0) + end;
    }
    const top = row ? -sign : 0, right = col < cols-1 ? sign : 0;
    const bottom = row < rows-1 ? -sign : 0, left = col ? sign : 0;
    const path = 'M' + x + ' ' + y +
      edge(x,y,x+w,y,top) + edge(x+w,y,x+w,y+h,right) +
      edge(x+w,y+h,x,y+h,bottom) + edge(x,y+h,x,y,left) + 'Z';
    const pad = 2.2 * r;
    // Centre each loose piece by its actual outline. Snapped pieces use the common cell centre.
    const l = left > 0 ? pad : 0, t = top > 0 ? pad : 0;
    const trayView = [x-l-3, y-t-3, w+l+(right>0 ? pad : 0)+6, h+t+(bottom>0 ? pad : 0)+6].join(' ');
    return {id, path, x, y, w, h, pad, trayView, view: [x-pad, y-pad, w+2*pad, h+2*pad].join(' ')};
  });
}
export type Piece = ReturnType<typeof cutPuzzle>[number];
