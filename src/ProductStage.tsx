import { useEffect, useRef, useState } from "react";
import { Combine, Layers3, Rotate3D } from "lucide-react";
import { snapSound } from "./audio";

const stops = [
  { at: .17, label: "전체", title: "SPHAERA", Icon: Rotate3D },
  { at: .43, label: "분리", title: "SPHAERA", Icon: Layers3 },
  { at: .50, label: "프레임", title: "FRAME" },
  { at: .61, label: "렌즈", title: "LENS" },
  { at: .72, label: "코받침", title: "NOSE PAD" },
  { at: .90, label: "결합", title: "SPHAERA", Icon: Combine },
];
const ease = (p:number,a:number,b:number) => {
  const t=Math.max(0,Math.min(1,(p-a)/(b-a)));
  return t*t*(3-2*t);
};

export function ProductStage({still}: {still:boolean}) {
  const track = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [selected, select] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const jump = useRef((_at: number)=>{});

  useEffect(() => {
    const section = track.current!;
    const surface = canvas.current!;
    const sprint = section.closest("section.sprint") as HTMLElement;
    const transition = sprint.querySelector<HTMLElement>("#transition")!;
    const buttons = section.querySelector<HTMLElement>(".product-bottom")!;
    const pin = section.parentElement!;
    const controller = new AbortController();
    const {signal} = controller;
    let scene: Awaited<ReturnType<typeof import("./eyewear").createEyewear>> | undefined;
    let frame = 0, last = 0, current = -1;
    let progress = still ? stops[0].at : 0, target = progress;
    let start = 0, range = 1, dx = 0, dy = 0;
    const set = (key:string,value:number)=>section.style.setProperty(key,String(value));

    function paint() {
      const p = progress;
      if (!still && p <= 0) {
        section.style.visibility = "hidden";
        section.removeAttribute("data-usable");
        current=-1;
        return;
      }
      section.style.visibility = "visible";
      const index = p<.36 ? 0 : p<.468 ? 1 : p<.55 ? 2 : p<.66 ? 3 : p<.77 ? 4 : p<.847 ? 1 : 5;
      const ui=ease(p,.148,.17)-ease(p,.908,.937);
      set("--pose",Math.max(0,Math.min(1,(p-.17)/.73)));
      set("--fade",ease(p,0,.052));
      set("--light",ease(p,.06,.16));
      set("--controls",ui);
      set("--out",ease(p,.915,.969));
      set("--end",ease(p,.953,.998));
      set("--spread",ease(p,.365,.413)-ease(p,.435,.465)+ease(p,.766,.788)-ease(p,.805,.835));
      section.toggleAttribute("data-usable",ui>.65);
      buttons.inert=ui<=.65;
      surface.tabIndex = ui>.65 ? 0 : -1;
      if (index !== current) {
        if (current!==-1 && (index===1 || index===5 || current===5)) snapSound();
        current=index;
        select(index);
      }
      scene?.draw(p,dx,dy);
    }
    function tick(time:number) {
      const dt=Math.max(1, Math.min(64,time-last));
      last=time;
      progress += (target-progress)*(1-Math.exp(-dt/76));
      if (Math.abs(progress-target)<.0001) progress=target;
      paint();
      frame=target===progress ? 0 : requestAnimationFrame(tick);
    }
    function sync(immediate=false) {
      if(!still) {
        const next=Math.max(0,Math.min(1,(-sprint.getBoundingClientRect().top-start)/range));
        if(next!==target) dx=dy=0;
        target=next;
      }
      if(immediate || target===0 || target===1) {
        if(immediate || target!==progress) {
          progress=target;
          paint();
        }
      } else if (!frame && progress!==target) {
        last=performance.now();
        frame=requestAnimationFrame(tick);
      }
    }
    function resize() {
      start=transition.offsetTop;
      range=Math.max(1,sprint.offsetHeight-pin.offsetHeight-start);
      scene?.resize();
      sync(true);
    }
    jump.current = at => {
      dx=dy=0;
      if(still) {
        target=at;
        section.scrollIntoView({behavior:"instant", block:"start"});
        sync(true);
      } else {
        window.scrollTo({top:scrollY+sprint.getBoundingClientRect().top+start+at*range,behavior:"smooth"});
        paint();
      }
    };
    let drag: {x:number;y:number;id:number} | null = null;
    surface.addEventListener("pointerdown",e=>{
      if(e.button!==0 || drag) return;
      surface.setPointerCapture(e.pointerId);
      drag={x:e.clientX,y:e.clientY,id:e.pointerId};
    },{signal});
    surface.addEventListener("pointermove",e=>{
      if(!drag || drag.id!==e.pointerId) return;
      dx+=(e.clientX-drag.x)*.012;
      dy=Math.max(-1.2,Math.min(1.2,dy+(e.clientY-drag.y)*.008));
      drag.x=e.clientX;
      drag.y=e.clientY;
      paint();
    },{signal});
    surface.addEventListener("lostpointercapture",()=>{drag=null;},{signal});
    surface.addEventListener("keydown",e=>{
      if (e.key==="ArrowLeft") dx-=.2;
      else if (e.key==="ArrowRight") dx+=.2;
      else if (e.key==="Home") dx=dy=0;
      else return;
      e.preventDefault();
      paint();
    },{signal});
    const observer=new ResizeObserver(resize);
    observer.observe(surface);
    observer.observe(sprint);
    if(!still) window.addEventListener("scroll",()=>sync(),{passive:true,signal});
    function fallback() {
      if(!signal.aborted) setUnavailable(true);
    }
    surface.addEventListener("webglcontextlost",fallback,{signal});
    surface.addEventListener("webglcontextrestored",()=>{
      if(scene) {setUnavailable(false);resize();}
    },{signal});
    // Warm up before the sprint reaches the photo-to-lens transition.
    const proximity = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || signal.aborted) return;
      proximity.disconnect();
      import("./eyewear").then(async ({createEyewear})=>{
        if(signal.aborted) return;
        const next = await createEyewear(surface,signal);
        if(signal.aborted) {next.dispose();return;}
        scene=next;
        resize();
        section.classList.add("model-ready");
      }).catch(fallback);
    }, {rootMargin:"1100px 0px"});
    proximity.observe(sprint);
    return ()=>{
      controller.abort();
      proximity.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
      section.classList.remove("model-ready");
      scene?.dispose();
    };
  },[still]);

  return (
    <section className={unavailable ? "studio fallback" : "studio"} ref={track} aria-label="스패라 제품 구성">
      <canvas ref={canvas} tabIndex={0} role="img" title="선글라스 회전" aria-label="회전 가능한 스패라 3D 콘셉트 모델" />
      <header>
        <div>
          <p className="overline"><i /> 04 / PRODUCT STUDY</p>
          <h2 className="display">{stops[selected].title}</h2>
        </div>
        <p className="spec">MATTE BLACK<br />PRIZM ROAD</p>
      </header>
      <div className="components" aria-hidden="true">
        <span>01 &nbsp; FRAME</span><span>02 &nbsp; LENS</span><span>03 &nbsp; NOSE PAD</span>
      </div>
      <div className="product-bottom">
        <p className="spec">OO9403-03 <b>/</b> 3D CONCEPT</p>
        <div className="poses" role="group" aria-label="선글라스 보기">
          {stops.map(({label, Icon, at},i)=>
            <button key={at} type="button" onClick={()=>jump.current(at)} aria-pressed={selected===i}>
              {Icon && <Icon size={17}/>}{label}
            </button>
          )}
        </div>
      </div>
      <div className="ending">
        <div className="wordmark"><i /> OAKLEY</div>
        <h2 className="display">THE ROAD <em>IS YOURS.</em></h2>
      </div>
    </section>
  );
}
