import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, PerspectiveCamera,
  Scene, ShaderMaterial, SphereGeometry, TextureLoader, WebGLRenderer,
} from "three";
import { surfaceShader } from "./surface";

const portal = 22;
const radius = 33;
const { sin, cos, PI } = Math;

// Two tangent circular arcs. All distances, including the camera track, are in metres.
function heading(s: number) {
  return Math.min(s, portal) / 83 + Math.max(s - portal, 0) / radius;
}

function point(s: number, x: number, y: number) {
  const a = heading(s);
  const b = heading(Math.min(s, portal));
  return [
    83 * (1 - cos(b)) + radius * (cos(b) - cos(a)) + x * cos(a),
    y,
    -83 * sin(b) + radius * (sin(b) - sin(a)) + x * sin(a)
  ] as const;
}

type Profile = [x: number, y: number][];
function tunnelRoute() {
  const vertices: number[] = [], local: number[] = [], uv: number[] = [], indices: number[] = [];
  // Sweep a cross-section along the same road. Keep local coordinates for lighting and paint.
  function sweep(kind: number, start: number, end: number, profile: Profile, rough = false) {
    const steps = Math.ceil((end - start) / (rough ? .23 : .75));
    const stride = profile.length;
    for (let i = 0; i <= steps; i++) {
      const s = start + (end - start) * i / steps;
      let length = 0;
      for (let j = 0; j < stride; j++) {
        let [x, y] = profile[j];
        if (j) length += Math.hypot(x - profile[j-1][0], y - profile[j-1][1]);
        if (rough) {
          const seam = s - y*.44;
          x += .44*sin(.77*s + y*.4) + .12*sin(seam*3.2) + .45*sin(.31*s);
          x += .07*sin(9*seam + y) + .045*sin(35.42*s+184.27*j);
          y += .06*cos(s*5.35 + j);
        }
        const k = vertices.length / 3;
        vertices.push(...point(s,x,y));
        local.push(s,x,y,kind);
        uv.push(s,length);
        if (i && j) indices.push(k-stride-1,k-1,k, k,k-stride,k-stride-1);
      }
    }
  }
  function box(kind: number, start: number, end: number, x: number, y: number, w: number, h: number) {
    const l = x-w/2, r = x+w/2;
    sweep(kind, start,end, [[l,y],[l,y+h],[r,y+h],[r,y],[l,y]]);
    for (const pos of [start,end]) {
      const k = vertices.length/3;
      for (const [a,b] of [[l,y],[l,y+h],[r,y+h],[r,y]]) {
        vertices.push(...point(pos,a,b));
        local.push(pos,a,b,kind);
        uv.push(a,b);
      }
      indices.push(k,k+1,k+2,k+2,k+3,k);
    }
  }
  sweep(1,-6,87,[[-4.32,0],[4.32,0]]);
  const arch: Profile = [[-4.5,0]];
  for (let i = 0; i <= 64; i++) {
    arch.push([-4.5*cos(i*PI/64), 1.65+4.5*sin(i*PI/64)]);
  }
  arch.push([4.5,0]);
  sweep(2,-6,portal,arch);
  for (const sign of [-1,1]) {
    box(3,-6,portal,sign*4.25,0,.55,.17);
    box(4,-6,portal,sign*4.43,1.53,.09,.055);
    box(4,-6,portal,sign*.24,6.01,.065,.14);
    for(let s = 1; s < portal; s+=3) {
      box(4,s,s+.12,sign*4.41,.66,.12,.36);
      box(6,s-.01,s+.12,sign*4.34,.75,.025,.16);
    }
  }
  box(4,-6,portal,0,6.04,.48,.1);
  for (let s=3; s<portal; s+=5.5) {
    box(4,s-.87,s+.87,0,5.9,.48,.18);
    for (const x of [-.105,.105]) box(5,s-.74,s+.74,x,5.865,.128,.04);
  }
  sweep(7,portal,87,[[-7,-1.8],[-5,.11],[-4.25,.03],[-3.95,-.02]]);
  sweep(7,portal,87,[[3.92,-.025],[4.65,.05],[7,.34],[11,.8]]);
  const rock: Profile = [];
  for (let i=0; i<=60; i++) rock.push([5.65+i*.077, i*.24-.4]);
  sweep(8,portal,87,rock,true);
  sweep(9,portal,87,[[-4.56,.49],[-4.42,.53],[-4.42,.57],[-4.51,.64],[-4.42,.72],[-4.42,.77],[-4.56,.81]]);
  for (let s=portal; s<87; s+=2.65) {
    box(10,s,s+.13,-4.58,0,.12,.78);
    box(10,s,s+.08,-4.41,.605,.028,.055);
    box(6,s,s+.145,-4.402,.69,.035,.075);
  }
  // Fixed grass clusters, so the verge stays in place when scrubbing backwards.
  let seed = 47;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  for (let i=0; i<7200; i++) {
    const s=portal+random()*33, side=random()>.45 ? 1 : -1;
    const x=side*(4.29+random()*(side===1 ? 1.65 : .62));
    const y=side===1 ? (x-4.29)*.108 : (-x-4.29)*.105;
    const size=(.036+random()*.19)*(.94+.23*sin(s*1.6));
    for (let blade=0;blade<4;blade++) {
      const k=vertices.length/3;
      const offset=random()*.08, height=size*(.6+random()*.54);
      const tint=random();
      for(const [dx,dy] of [[-.014,0],[.014,0],[random()*.17-.085,height]]) {
        vertices.push(...point(s+offset,x+dx,y+dy));
        local.push(s,x,y+dy,11);
        uv.push(tint,dy/height);
      }
      indices.push(k,k+1,k+2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position",new Float32BufferAttribute(vertices,3));
  geometry.setAttribute("route",new Float32BufferAttribute(local,4));
  geometry.setAttribute("uv",new Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export async function createRide(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const loader = new TextureLoader();
  const [atlas, landscape] = await Promise.all(["surfaces","alps"].map(name => loader.loadAsync("/ride/"+name+".jpg")));
  signal.throwIfAborted();
  const renderer = new WebGLRenderer({canvas, antialias:true, alpha:false});
  const scene = new Scene();
  const camera = new PerspectiveCamera(65,1,.035,330);
  const uniforms = {
    atlas: {value:atlas}, landscape:{value:landscape}, travel:{value:0}, portal:{value:portal}
  };
  const road = new Mesh(tunnelRoute(), new ShaderMaterial({
    uniforms, side:DoubleSide,
    vertexShader: `
      attribute vec4 route;
      varying vec4 vRoute;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 world;
      void main() {
        vRoute=route; vUv=uv; world=position; vNormal=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:surfaceShader,
  }));
  const sky = new Mesh(new SphereGeometry(220,64,32), new ShaderMaterial({
    uniforms, side:DoubleSide,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D landscape;
      uniform float travel;
      void main(){
        vec3 dir=normalize(ray);
        vec2 uv=vec2(.425+(atan(dir.x,-dir.z)-.095)/3.75,.48+(asin(dir.y)-.064)/1.25);
        vec3 color=texture2D(landscape,uv).rgb;
        float sun=exp(-length(dir.xy-vec2(.095,.064))*8.);
        float exitLight=smoothstep(10.,17.,travel)*(1.-smoothstep(18.,26.,travel));
        color+=vec3(1.,.77,.45)*sun*exitLight*.42;
        gl_FragColor=vec4(color*(1.16-.16*smoothstep(19.,29.,travel)),1.);
      }`
  }));
  scene.add(road,sky);
  return {
    resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65));
      renderer.setSize(w,h,false);
      camera.aspect=w/h;
      camera.fov=Math.max(46,Math.min(83,2*Math.atan(1.09/camera.aspect)*180/PI));
      camera.updateProjectionMatrix();
    },
    draw(s: number) {
      const pedal = s*.94;
      const lean = .5+.5*Math.tanh((s-22)*.28);
      const x = 1.08 + .53*lean + .055*sin(pedal);
      camera.position.set(...point(s,x,1.52+.017*sin(pedal*2)+.003*sin(s*12)));
      camera.rotation.set(-.05-.046*lean+.0035*sin(2*pedal), -heading(s)-.018-.1*lean+.004*sin(pedal), -.068*lean+.008*sin(pedal),"YXZ");
      sky.position.copy(camera.position);
      uniforms.travel.value=s;
      renderer.render(scene,camera);
    },
    dispose(){
      for(const mesh of [sky,road]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      atlas.dispose();
      landscape.dispose();
      renderer.dispose();
    }
  };
}
