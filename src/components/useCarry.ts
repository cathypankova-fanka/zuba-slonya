import React,{useRef,useState} from 'react';

export type XY={x:number;y:number};

// A tap has no drop coordinates. Always measure travel from the initial press.
export function useCarry(drop:(index:number,at?:XY)=>void, over?:(at:XY)=>void) {
  const pointer=useRef<(XY & {id:number;index:number;moved:boolean})|null>(null);
  const [carry,move]=useState<(XY & {index:number})|null>(null);
  const clear=()=>{pointer.current=null;move(null)};
  const bind=(index:number)=>({
    onPointerDown(e:React.PointerEvent){
      if(!e.isPrimary||e.button!==0||pointer.current)return;
      e.currentTarget.setPointerCapture(e.pointerId);
      pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY,index,moved:false};
    },
    onPointerMove(e:React.PointerEvent){
      const p=pointer.current;
      if(p?.id!==e.pointerId)return;
      if(!p.moved&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<=7)return;
      p.moved=true;
      const at={x:e.clientX,y:e.clientY};
      over?.(at);
      move({...at,index:p.index});
    },
    onPointerCancel(e:React.PointerEvent){if(pointer.current?.id===e.pointerId)clear()},
    onLostPointerCapture(e:React.PointerEvent){if(pointer.current?.id===e.pointerId)clear()},
    onPointerUp(e:React.PointerEvent){
      const p=pointer.current;
      if(p?.id!==e.pointerId)return;
      clear();
      drop(p.index,p.moved||Math.hypot(e.clientX-p.x,e.clientY-p.y)>7?{x:e.clientX,y:e.clientY}:undefined);
    },
    onClick(e:React.MouseEvent){if(e.detail===0)drop(index)},
  });
  return {carry,bind};
}
