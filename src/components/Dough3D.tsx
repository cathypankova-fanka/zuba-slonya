import React, { useEffect, useRef, useState } from 'react';

// Polar mesh. Flatten the dome while rolling, leaving a raised rim.
// The pointer presses into the surface, and normals follow the deformation.
const vertex = `#version 300 es
layout(location=0) in vec2 polar;
uniform float progress;
uniform vec3 finger;
out vec3 world;
out vec2 uv;
out float edge;
void main(){
  float a=polar.x, r=polar.y;
  vec2 dir=vec2(cos(a),sin(a));
  uv=dir*r;
  float radius=mix(.53,.967,progress);
  float irregular=.013*sin(7.*a)+.008*sin(13.*a+1.)+.005*cos(19.*a);
  vec2 p=uv*radius*(1.+irregular*r*r*r);
  float d=distance(p,finger.xy);
  float press=finger.z*exp(-d*d*30.);
  float rim=exp(-pow(abs(r-.884)*12.,2.));
  float dome=sqrt(max(0.,1.-r*r));
  float h=mix(.38*dome,.062+.102*rim,progress);
  h+=.004*sin(22.*p.x)*sin(21.*p.y)+irregular*r*r*r*.28;
  h*=1.-smoothstep(.94,1.,r);
  h*=1.-press*.7;
  p+=.045*(p-finger.xy)*press;
  edge=smoothstep(.72,.96,r);
  world=vec3(p.x,-p.y,h);
  gl_Position=vec4(world.x,world.y*.978+h*.195,-h,1.);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 world;
in vec2 uv;
in float edge;
uniform float heat;
out vec4 color;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54); }
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
  vec3 n=normalize(cross(dFdx(world),dFdy(world)));
  vec3 light=normalize(vec3(-.6,.72,.68));
  float grain=noise(uv*155.);
  float flour=noise(uv*8.)*.55+noise(uv*25.)*.3+grain*.15;
  float pores=smoothstep(.78,.97,noise(uv*56.));
  float diffuse=max(0.,dot(n,light));
  vec3 base=mix(vec3(1.,.84,.62),vec3(.99,.65,.31),edge*.64);
  base=mix(base,vec3(1.,.965,.825),smoothstep(.18,.86,flour)*.68);
  vec3 c=base*(vec3(.75,.655,.54)+diffuse*.47);
  c+=.07*pow(max(0.,dot(n,normalize(light+vec3(0,0,1)))),10.);
  c+=.05*(grain-.5)-.075*pores;
  float bubbles=smoothstep(.57,.84,noise(uv*16.)*.68+noise(uv*51.)*.32);
  c=mix(c,c*vec3(1.04,.71,.36)-bubbles*vec3(.26,.35,.21),heat);
  color=vec4(c,1.);
}`;

function makeRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  const rings = 80, segments = 144;
  const points = [], indices = [];
  for (let i = 0; i <= rings; i++) {
    for (let j = 0; j < segments; j++) {
      points.push(j * 2 * Math.PI / segments, i / rings);
      if (i === rings) continue;
      const a = i * segments + j, b = i * segments + (j + 1) % segments;
      indices.push(a,b,a + segments,b,b + segments,a + segments);
    }
  }
  const vertices = gl.createBuffer(), triangles = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangles);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const progress = gl.getUniformLocation(program, 'progress');
  const heat = gl.getUniformLocation(program, 'heat');
  const finger = gl.getUniformLocation(program, 'finger');
  return {
    render(t: number, x: number, y: number, depth: number, toast: number) {
      gl.uniform1f(heat,toast);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(progress, t);
      gl.uniform3f(finger, x, y, depth);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    },
    dispose() {
      gl.deleteBuffer(vertices);
      gl.deleteBuffer(triangles);
      gl.deleteProgram(program);
    },
  };
}

export function Dough3D({ progress, children, heat=0, knead=true }: { heat?: number; knead?:boolean; progress: number; children: React.ReactNode }) {
  const toast = useRef(heat);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);
  const redraw = useRef<(p: number) => void>(() => {});
  useEffect(() => {
    const el = canvas.current!;
    const scene = makeRenderer(el);
    if (!scene) { setFallback(true); return; }
    const board = el.parentElement!;
    let frame = 0, x = 0, y = 0, t = 0, depth = 0, down = false;
    const draw = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        depth = down ? 1 : depth * .78;
        scene.render(t, x, y, depth, toast.current);
        if (!down && depth > .01) draw();
      });
    };
    redraw.current = p => { t = p; draw(); };
    const press = (e: PointerEvent) => {
      if (!down && e.type !== 'pointerdown') return;
      down = true;
      const r = board.getBoundingClientRect();
      x = (e.clientX - r.left) * 2 / r.width - 1;
      y = (e.clientY - r.top) * 2 / r.height - 1;
      draw();
    };
    const release = () => { down = false; draw(); };
    const lost = () => setFallback(true);
    if(knead) board.addEventListener('pointerdown', press);
    board.addEventListener('pointermove', press);
    board.addEventListener('lostpointercapture', release);
    el.addEventListener('webglcontextlost', lost);
    return () => {
      cancelAnimationFrame(frame);
      board.removeEventListener('pointerdown', press);
      board.removeEventListener('pointermove', press);
      board.removeEventListener('lostpointercapture', release);
      el.removeEventListener('webglcontextlost', lost);
      scene.dispose();
    };
  }, [knead]);
  useEffect(() => { toast.current=heat; redraw.current(progress); }, [progress, heat, knead]);
  return fallback ? <>{children}</> : <canvas ref={canvas} width="640" height="640" aria-label="Тесто"
    className="absolute inset-0 w-full h-full pointer-events-none" style={{ filter: 'drop-shadow(0 .9vmin .7vmin #733e1b77)' }} />;
}
