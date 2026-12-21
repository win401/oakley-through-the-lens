import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

type Point = (u: number, v: number) => T.Vector3;
const { sin, cos, abs, PI, pow } = Math;
const { smoothstep, lerp } = T.MathUtils;

// Each grid follows the curved outline of a part, including its narrow bevels.
function surface(cols: number, rows: number, point: Point) {
  const geometry = new T.PlaneGeometry(1, 1, cols, rows);
  const pos = geometry.getAttribute("position");
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const p = point(i / cols, 1 - j / rows);
      pos.setXYZ(j * (cols + 1) + i, p.x, p.y, p.z);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

function rounded(t: number) {
  return Math.sign(t) * pow(abs(t), .47);
}

// Develop the shield in arc length, then wrap it around the face.
function wrap(u: number, y: number, depth: number) {
  const r = 84 + depth - y*y/380;
  return new T.Vector3(r * sin(u/84), y, r * cos(u/84) - 84 + .095*y);
}
function brow(u: number) {
  return 20.5 - 4.5*pow(abs(u)/80, 2.6);
}
function chin(u: number) {
  const a = abs(u);
  return -23 + 24.5*(1-smoothstep(a, 2, 18)) + 4*smoothstep(a, 23, 69) + 3*smoothstep(a, 58, 73);
}
function shield(u: number, v: number, offset: number) {
  const x = (2*u-1) * (78 - 12*pow(1-v, 1.5) - 5*pow(1-v, 16) - 2*pow(v, 15));
  const vent = 3.25*(1-smoothstep(abs(x), 11, 16));
  return wrap(x, lerp(chin(x), brow(x) - 1.6 - vent, v), offset);
}

// Paired points on the top and bottom edges of the photographed lens (1672 x 941).
// Maintain correspondence at the vent and nose notch, not just the bounding box.
const contour = [
  [0,501,296,488,408], [.018,518,261,498,431], [.042,538,228,517,446],
  [.07,566,207,558,460], [.13,634,188,635,483], [.22,770,163,765,518],
  [.30,908,150,879,546], [.35,992,145,952,562], [.37,1031,144,982,566],
  [.39,1059,144,1008,560], [.40,1063,158,1023,550], [.416,1072,161,1041,530],
  [.433,1098,163,1073,487], [.46,1138,166,1117,402], [.48,1165,168,1136,371],
  [.49,1177,169,1153,358], [.50,1190,170,1174,351], [.51,1205,172,1197,353],
  [.525,1223,174,1217,363], [.54,1240,176,1230,383], [.56,1261,179,1244,434],
  [.58,1283,182,1253,495], [.59,1300,184,1251,524], [.60,1308,179,1260,547],
  [.61,1310,169,1274,571], [.68,1350,180,1309,565], [.79,1404,201,1355,551],
  [.90,1439,227,1394,534], [.97,1455,247,1415,478], [1,1460,269,1430,430],
];

function matchPhoto(geometry: T.BufferGeometry) {
  const uv = geometry.getAttribute("uv");
  const coords: number[] = [];
  for (let i=0; i<uv.count; i++) {
    const u=uv.getX(i), v=uv.getY(i);
    const k=contour.findIndex(row=>row[0]>=u);
    const a=contour[Math.max(0,k-1)], b=contour[k];
    const t=k===0 ? 0 : (u-a[0])/(b[0]-a[0]);
    const sample=(j:number)=>lerp(a[j],b[j],t);
    const bend=-10*(1-smoothstep(u,0,.075))+12*smoothstep(u,.88,1);
    const x=lerp(sample(3),sample(1),v)+bend*sin(v*PI);
    coords.push(x/1672,1-lerp(sample(4),sample(2),v)/941);
  }
  geometry.setAttribute("photoUV",new T.Float32BufferAttribute(coords,2));
}

function mirror(texture: T.Texture, photo: T.Texture) {
  return new T.ShaderMaterial({
    uniforms: {
      mountains: { value: texture }, photo: {value: photo},
      cover: {value: new T.Vector4()}, morph: {value: 0}, coating: {value:0}
    },
    vertexShader: `
      attribute vec2 photoUV;
      uniform vec4 cover;
      uniform float morph;
      varying vec2 source;
      varying vec3 n;
      varying vec2 st;
      void main() {
        n = normalMatrix * normal;
        st = uv;
        source = photoUV;
        vec4 projected = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        vec2 registered = (photoUV * cover.xy + cover.zw)*2.-1.;
        gl_Position = vec4(mix(registered,projected.xy,morph),projected.zw);
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec2 st;
      uniform sampler2D mountains;
      uniform sampler2D photo;
      uniform float coating;
      varying vec2 source;
      void main() {
        vec3 N = normalize(n);
        vec3 R = reflect(vec3(0.,0.,-1.), N);
        // Keep the horizon in the curved lens as it pitches toward the studio floor.
        float elevation = .6*R.y + .29 + .065*(st.y-.5);
        vec2 env = vec2(.446 + atan(R.x, R.z)*.205, .48 + elevation);
        vec3 sky = texture2D(mountains, env).rgb;
        float light = dot(sky, vec3(.25,.6,.15));
        float incidence = 1. - abs(N.z);
        float band = clamp(.63 + elevation*.97 - incidence*.54 + R.x*.10,0.,1.);
        vec3 base = mix(vec3(.14,.009,.28),vec3(.92,.018,.12),smoothstep(.05,.56,band));
        base = mix(base,vec3(1.,.55,.025),smoothstep(.46,.91,band));
        base = mix(base,vec3(.32,.05,.41),smoothstep(.33,.75,incidence));
        vec3 c = base * (.29 + light*1.04) + vec3(.34,.19,.046)*pow(light,4.);
        float strip = smoothstep(.22,.24,elevation-.095*R.x);
        c += vec3(.19,.14,.13)*strip;
        c += .11*smoothstep(.97,.99,abs(R.x));
        c += vec3(.8,.97,1.)*pow(incidence,4.)*.74;
        float rim = min(min(st.x,1.-st.x)*3.,min(st.y,1.-st.y));
        c *= .62 + .38*smoothstep(0.,.017,rim);
        float glint = exp(-pow(abs(st.x-.13*st.y-coating*1.6+.34)*12.,2.));
        c += vec3(.82,.67,.57)*glint*sin(coating*3.14159);
        gl_FragColor = vec4(mix(texture2D(photo,source).rgb,c,coating),1.);
      }`
  });
}

function glasses(texture: T.Texture, photo: T.Texture) {
  const model = new T.Group(), frame = new T.Group(), lens = new T.Group(), nose = new T.Group();
  model.add(frame, lens, nose);
  const finish = (color: number, roughness: number, metalness = .08) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide });
  const graphite = finish(0x131416,.33);
  graphite.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", `
      #include <roughnessmap_fragment>
      float grain = fract(sin(dot(floor(vViewPosition.xy*32.),vec2(71.2,45.2)))*4871.5);
      roughnessFactor += .11*(grain-.5);
      diffuseColor.rgb *= .9+.2*grain;
    `);
  };
  const rubber = finish(0x08090b,.68);
  const polished = finish(0x24272a,.18,.64);
  const alloy = finish(0xd3d5d4,.21,.88);
  const edge = finish(0x490e21,.21,.4);
  const inside = finish(0x33152c,.18,.57);
  function part(group: T.Group, material: T.Material, cols: number, rows: number, point: Point) {
    group.add(new T.Mesh(surface(cols,rows,point),material));
  }
  const glass = mirror(texture,photo);
  const front = new T.Mesh(surface(180,32,(u,v)=>shield(u,v,0)),glass);
  matchPhoto(front.geometry);
  lens.add(front);
  part(lens, inside, 180, 32, (u,v)=>shield(u,v,-1.55));
  for (const end of [0,1]) {
    part(lens,edge,180,1,(u,v)=>shield(u,end,-1.55*v));
    part(lens,edge,32,1,(u,v)=>shield(end,u,-1.55*v));
  }
  // Upper rail with a central air gap and thicker outriggers.
  part(frame,graphite,180,32,(u,v)=>{
    const x = (u*2-1)*81;
    const wing = smoothstep(abs(x),58,81);
    const y = brow(x) + .6 - 2.7*wing + (3.2+2.7*wing)*rounded(sin(v*2*PI));
    return wrap(x,y,-1.7+(3.45+1.6*wing)*rounded(cos(v*2*PI)));
  });
  part(frame,polished,140,6,(u,v)=>{
    const x = (u*2-1)*71;
    return wrap(x,brow(x)+.65+v*.62,1.84+1.45*smoothstep(abs(x),58,81));
  });

  for (const side of [-1,1]) {
    const arm = (d: number, height: number, depth: number) => {
      const taper = smoothstep(d,15,68);
      const hook = smoothstep(d,70,126);
      return new T.Vector3(
        side*(67.1+5.5*sin(d/125*PI)-6*hook + depth),
        13.7 - 3.8*taper - 9*hook + height,
        -33-d
      );
    };
    function temple(start: number, end: number, material: T.Material, grip: boolean) {
      part(frame,material,96,24,(u,v)=>{
        const d = lerp(start,end,u);
        const cap = Math.sqrt(Math.max(0,1-pow(Math.max(0,1-Math.min(d-start,end-d)/(grip ? 3.6 : 1)),2)));
        const h = grip ? 3.15+1.1*sin(PI*u) : 6.1-3.2*smoothstep(d,13,57);
        const w = grip ? 2.05 : 3.35-1.57*smoothstep(d,9,48);
        return arm(d,cap*h*rounded(sin(2*PI*v)),cap*w*rounded(cos(2*PI*v)));
      });
    }
    temple(-2,10,graphite,false);
    temple(9.9,65,graphite,false);
    temple(61,126,rubber,true);
    part(frame,polished,64,2,(u,v)=>arm(15+u*43, -1.1+v*1.15, 3.43-1.57*smoothstep(15+u*43,9,48)));
    // Raised elliptical temple badge and contrasting inset.
    part(frame,rubber,60,7,(u,v)=>arm(18+11.9*v*cos(2*PI*u),4.72*v*sin(2*PI*u),3.5));
    part(frame,alloy,72,14,(u,v)=>{
      const a = u*2*PI, b = v*2*PI;
      return arm(18+(8.65+1.85*cos(b))*cos(a),(3.15+.56*cos(b))*sin(a),3.85+.45*sin(b));
    });
    for (let i=0; i<12; i++) {
      part(frame,polished,3,4,(u,v)=>arm(74+2*i+u*.42+v*2, -1.9+v*3.8,2.07));
    }
    part(nose,rubber,56,20,(u,v)=>{
      const x = 17*u;
      const h = chin(x) - 1.65;
      const radius = 1.98+1.25*sin(PI*u);
      return wrap(side*(x+radius*sin(PI*u)*cos(2*PI*v)),h+radius*cos(2*PI*v),-1.2+3.15*sin(2*PI*v));
    });
    const pad = new T.Mesh(new T.SphereGeometry(1,32,24),rubber);
    pad.scale.set(3,11.5,5.8);
    pad.position.set(11.5*side,-13,-6.5);
    pad.rotation.z=.38*side;
    nose.add(pad);
  }
  return {model,frame,lens,nose,front,glass};
}

export async function createEyewear(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const loader = new T.TextureLoader();
  const [texture,photo] = await Promise.all(["alps","focus"].map(name=>loader.loadAsync("/ride/"+name+".jpg")));
  signal.throwIfAborted();
  const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true});
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1,1,1,-1,1,900);
  camera.position.z=500;
  const studio = new RoomEnvironment();
  const generator = new T.PMREMGenerator(renderer);
  const reflection = generator.fromScene(studio,.025);
  scene.environment = reflection.texture;
  scene.environmentIntensity = .79;
  generator.dispose();
  studio.dispose();
  const key = new T.DirectionalLight(0xfff6ed,2.45);
  key.position.set(-4,6,5);
  const rim = new T.DirectionalLight(0xeef4ff,3.5);
  rim.position.set(4,4,-3);
  const {model,frame,lens,nose,front,glass} = glasses(texture,photo);
  scene.add(model,key,rim);

  // Fit the moving parts using a sparse sample of their vertices, not a fixed desktop crop.
  const anchors: {part: T.Object3D; point: T.Vector3}[] = [];
  for (const part of [frame,lens,nose]) {
    part.children.forEach(object => {
      if (!(object instanceof T.Mesh)) return;
      const points = object.geometry.getAttribute("position");
      object.updateMatrix();
      for(let i=0;i<points.count;i+=Math.ceil(points.count/110)) {
        anchors.push({part,point:new T.Vector3().fromBufferAttribute(points,i).applyMatrix4(object.matrix)});
      }
    });
  }
  const bounds = new T.Box3(), sample = new T.Vector3(), center = new T.Vector3();
  let width = 0, height = 0;
  const pieces = [frame,lens,nose];
  const detailBounds = pieces.map(()=>new T.Box3());

  function draw(p: number, dragX = 0, dragY = 0) {
    if (!width || !height) return;
    const ease = (a:number,b:number) => smoothstep(p,a,b);
    const morph = ease(.045,.135);
    const frameEntry = ease(.094,.153);
    const padEntry = ease(.105,.164);
    const spin = ease(.18,.36);
    const open = ease(.32,.427) - ease(.785,.889);
    const close = ease(.79,.90);
    const portrait = width < height;
    const entry = 1-ease(.095,.177);
    const detail = [
      ease(.437,.491)-ease(.51,.56),
      ease(.546,.60)-ease(.62,.667),
      ease(.655,.71)-ease(.73,.779)
    ];
    const [rail,shieldOnly,pads] = detail;
    const hero = Math.max(...detail);
    const yaw = -.52 - spin*(2*PI-1.08) - (portrait ? .42 : .015)*open - close*.8;
    const turn = yaw + (.56-yaw)*entry - .45*shieldOnly + .4*rail - .8*pads;
    model.rotation.set(.22+.13*spin+(portrait ? .09 : -.07)*open-.17*close-.14*entry-.16*rail+dragY,
      turn+dragX, -.09+.12*spin+.02*open-.09*close+.11*entry,"ZXY");
    frame.position.set(0,(portrait ? 51 : 19)*open + entry*17,-17*open);
    lens.position.set(0,-7*open,36*open);
    nose.position.set(0,-(portrait ? 55 : 38)*open-entry*16,59*open);
    lens.rotation.x = (portrait ? -.19 : -.085)*open;
    nose.rotation.x = -.25*open;
    model.updateMatrixWorld();

    // Fade the surroundings first. The front keeps its source UVs as it bends into 3D.
    glass.uniforms.morph.value = morph;
    glass.uniforms.coating.value = ease(.056,.132);

    for (const mesh of lens.children) mesh.visible = mesh===front || morph>.996;
    bounds.makeEmpty();
    for(const box of detailBounds) box.makeEmpty();
    for(const anchor of anchors) {
      sample.copy(anchor.point).applyMatrix4(anchor.part.matrixWorld);
      bounds.expandByPoint(sample);
      detailBounds[pieces.indexOf(anchor.part as T.Group)].expandByPoint(sample);
    }
    bounds.getCenter(center);
    const fit = (box:T.Box3, minW:number, minH:number, fraction:number) => Math.min(
      width * (portrait ? .89 : fraction) / Math.max(minW,box.max.x-box.min.x),
      height * (portrait ? .54 : .57) / Math.max(minH,box.max.y-box.min.y)
    );
    let scale = fit(bounds,170-18*open,95,.79);
    const index = detail.indexOf(hero);
    const solo = detailBounds[index];
    scale = lerp(scale,fit(solo, index===2 ? 56 : 0, index===2 ? 38 : 0, .81),hero);
    center.lerp(solo.getCenter(sample),hero);
    scale = lerp(scale,Math.min(width*.88/131,height*.72/45),entry);
    center.multiplyScalar(1-entry);
    // Slide solid parts onto the photographed lens, then isolate each macro.
    const inverse = model.quaternion.clone().invert();
    pieces.forEach((piece,i)=>{
      const entering = i===0 ? 1-frameEntry : i===2 ? padEntry-1 : 0;
      const offset = entering + (i<index ? 1 : -1)*(hero-detail[i]);
      piece.visible = Math.abs(offset) < .999;
      if (offset!==0) {
        sample.set(0,offset*height/scale,0).applyQuaternion(inverse);
        piece.position.add(sample);
      }
    });
    camera.position.x = center.x;
    camera.position.y = center.y + height*.015/scale;
    camera.left = -width*.5/scale;
    camera.right = -camera.left;
    camera.top = height*.5/scale;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  return {
    draw,
    resize() {
      width=canvas.clientWidth;
      height=canvas.clientHeight;
      // Match object-fit: cover and object-position of the preceding full-bleed portrait.
      const ratio = Math.max(width/photo.image.width,height/photo.image.height);
      const x = photo.image.width*ratio/width, y = photo.image.height*ratio/height;
      glass.uniforms.cover.value.set(x,y,(1-x)*(innerWidth<=700 ? .60 : .56),(1-y)*.62);
      renderer.setPixelRatio(Math.min(devicePixelRatio,2));
      renderer.setSize(width,height,false);
    },
    dispose() {
      const materials = new Set<T.Material>();
      model.traverse(object=>{
        if(object instanceof T.Mesh) {
          object.geometry.dispose();
          materials.add(object.material);
        }
      });
      materials.forEach(material=>material.dispose());
      reflection.dispose();
      texture.dispose();
      photo.dispose();
      renderer.dispose();
    }
  };
}
