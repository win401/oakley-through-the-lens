import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight, Building2, ChevronsRight, Mountain, MoveHorizontal, Pause, Play, RotateCcw, Trees, Volume2, VolumeX } from "lucide-react";
import { rideSound, soundOff, soundOn } from "./audio";
import "@fontsource/anton/latin-400.css";
import { ProductStage } from "./ProductStage";

const tunnel = "/ride/tunnel.jpg";
const road = "/ride/road.jpg";
const routes = [
  { id: "road", name: "산악 도로", Icon: Mountain },
  { id: "forest", name: "숲길", Icon: Trees },
  { id: "city", name: "도심", Icon: Building2 }
];

function AudioButton() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) { soundOff(); setEnabled(false); }
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      soundOff();
    };
  }, []);
  return <button type="button" className="audio-button" aria-label="효과음" aria-pressed={enabled}
    title={enabled ? "효과음 끄기" : "효과음 켜기"} onClick={() => {
      setEnabled(!enabled);
      if (enabled) soundOff();
      else soundOn().catch(() => setEnabled(false));
    }}>
    {enabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
  </button>;
}
// Outline of the rider in road.jpg, in source pixels. The road behind it is 3D.
const cockpit = "0,775 79,794 149,790 194,796 203,765 230,741 263,722 308,718 324,675 338,662 365,658 388,669 393,688 383,754 403,766 405,794 397,821 386,832 384,848 440,853 631,852 649,856 789,857 794,843 811,824 829,820 874,820 892,831 903,856 1057,858 1071,854 1265,853 1293,851 1283,828 1289,815 1277,798 1278,775 1293,757 1288,692 1298,670 1312,662 1343,661 1364,674 1383,722 1429,730 1469,756 1488,786 1550,780 1600,786 1672,768 1672,941 0,941"
  .split(" ").map(point => {
    const [x,y] = point.split(",").map(Number);
    return `${x / 16.72}% ${y / 9.41}%`;
  }).join(",");
const ease = (start: number, end: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - start) / (end - start)));
  return t * t * (3 - 2 * t);
};

type MotionProps = { still: boolean; toggleMotion: () => void };

function RideHero({ still, toggleMotion }: MotionProps) {
  const sequence = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const meter = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const section = sequence.current!;
    const pin = section.firstElementChild as HTMLElement;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const controller = new AbortController();
    const surface = canvas.current!;
    let ride: Awaited<ReturnType<typeof import("./ride").createRide>> | undefined;
    let frame = 0, progress = 0, target = 0, last = 0;
    function render() {
      const distance = progress * 36;
      const speed = Math.min(1, Math.abs(target-progress)*16);
      rideSound(still ? 1 : progress, speed);
      section.style.setProperty("--speed", String(speed));
      section.style.setProperty("--wear", String(ease(.74,.98,progress)));
      meter.current!.textContent = distance.toFixed(1).padStart(4, "0");
      const lean = ease(.48, .9, progress);
      section.style.setProperty("--travel", String(progress));
      section.style.setProperty("--daylight", String(ease(.46, .69, progress)));
      section.style.setProperty("--title-exit", String(ease(.012, .15, progress)));
      section.style.setProperty("--bend", String(ease(.65, .8, progress) - ease(.89, 1, progress)));
      section.style.setProperty("--sway", `${Math.sin(distance * .94) * .55 + lean * 1.25}%`);
      section.style.setProperty("--bob", `${Math.sin(distance * 1.88) * 2.2}px`);
      section.style.setProperty("--steer", `${Math.sin(distance * .94) * .9 + lean * 2}deg`);
      ride?.draw(distance);
    }
    function tick(now: number) {
      const dt = Math.min(60, now - last);
      last = now;
      progress += (target - progress) * (1 - Math.exp(-dt / 100));
      if (Math.abs(progress - target) < .0001) progress = target;
      render();
      frame = progress === target ? 0 : requestAnimationFrame(tick);
    }
    function scroll() {
      const range = section.offsetHeight - pin.offsetHeight;
      target = range > 0 ? Math.max(0, Math.min(1, -section.getBoundingClientRect().top / range)) : 0;
      if (!frame && progress !== target) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    function resize() {
      ride?.resize();
      scroll();
      progress = target;
      render();
    }
    function sync() {
      section.classList.remove("static-ride");
      section.classList.toggle("riding", !!ride && !still && !reduce.matches);
      resize();
    }
    function fallback() {
      if (controller.signal.aborted) return;
      section.classList.remove("riding");
      section.classList.add("static-ride");
      resize();
    }
    if (!still && !reduce.matches) {
      import("./ride").then(async ({ createRide }) => {
        if (controller.signal.aborted) return;
        const scene = await createRide(surface, controller.signal);
        if (controller.signal.aborted) return;
        ride = scene;
        sync();
      }).catch(fallback);
    }
    surface.addEventListener("webglcontextlost", fallback, { signal: controller.signal });
    surface.addEventListener("webglcontextrestored", sync, { signal: controller.signal });
    window.addEventListener("scroll", scroll, { passive: true, signal: controller.signal });
    window.addEventListener("resize", resize, { signal: controller.signal });
    sync();
    return () => {
      controller.abort();
      ride?.dispose();
      cancelAnimationFrame(frame);
    };
  }, [still]);

  return (
    <section className={still ? "ride-sequence no-motion" : "ride-sequence"} ref={sequence} id="ride" aria-labelledby="ride-title">
      <div className="hero">
        <div className="hero-media" aria-hidden="true">
          <img className="hero-tunnel" src={tunnel} alt="" fetchPriority="high" />
          <canvas ref={canvas} />
          <div className="peripheral" />
          <img className="cockpit" src={road} style={{ clipPath: `polygon(${cockpit})` }} alt="" />
          <div className="visor" />
          <div className="hero-shade" />
        </div>
        <header className="masthead">
          <a href="#ride" className="wordmark" aria-label="Oakley 처음으로"><i />OAKLEY</a>
          <nav aria-label="챕터">
            <a href="#ride">라이딩</a>
            <a href="#lens">렌즈 비교</a>
            <a href="#sprint">스프린트</a>
            <a href="#eyewear">스패라</a>
          </nav>
          <button type="button" className="motion-button" aria-label="모션 줄이기" aria-pressed={still}
            title={still ? "모션 켜기" : "모션 줄이기"} onClick={() => {
            if (!still && sequence.current!.getBoundingClientRect().top < 0) {
              sequence.current!.scrollIntoView({ behavior: "instant" });
            }
            toggleMotion();
          }}><span>MOTION {still ? "OFF" : "ON"}</span>{still ? <Play size={16} /> : <Pause size={16} />}</button>
        </header>
        <div className="hero-copy">
          <p className="overline"><i /> OAKLEY PERFORMANCE <b>/</b> CYCLING</p>
          <h1 className="display" id="ride-title"><span>THROUGH</span> <span>THE <em>LENS</em></span></h1>
          <p className="hero-line">같은 길, 다른 시야.</p>
        </div>
        <div className="bend" aria-hidden="true"><ChevronsRight /> TURN 01 <span>/</span> R33</div>
        <div className="ride-hud">
          <div className="meter" aria-hidden="true">
            <span className="meter-value" ref={meter}>00.0</span> M
            <div className="ticks"><div /></div> <span>36 M</span>
          </div>
          <a href="#lens" className="chapter-link"><span>02</span> 렌즈 비교 <ArrowDown size={17} /></a>
        </div>
        <div className="ride-progress" aria-hidden="true" />
      </div>
    </section>
  );
}

// One animation frame per scroll, with independent timing for the lens entry and the pinned finish.
function useChapters(still: boolean) {
  const chapters = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = chapters.current!;
    const lens = root.querySelector<HTMLElement>("#lens")!;
    const sprint = root.querySelector<HTMLElement>("#sprint")!;
    const transition = sprint.querySelector<HTMLElement>("#transition")!;
    let frame = 0;
    function update() {
      frame = 0;
      const vh = innerHeight;
      const top = lens.getBoundingClientRect().top;
      const rect = sprint.getBoundingClientRect();
      const travel = -rect.top / Math.max(1, transition.offsetTop);
      const reveal = still ? 1 : ease(vh * .94, vh * .28, top);
      lens.style.setProperty("--enter", String(1 - reveal));
      lens.style.setProperty("--ribbon", String(still ? 0 : rect.top / vh));
      sprint.style.setProperty("--approach", String(still ? 1 : ease(vh, 0, rect.top)));
      sprint.style.setProperty("--push", String(still ? 0 : ease(0, .55, travel)));
      sprint.style.setProperty("--cut", String(still ? 1 : ease(.31, .69, travel)));
      sprint.style.setProperty("--focus", String(still ? 1 : ease(.54, .84, travel)));
      sprint.style.setProperty("--handoff", String(still ? 0 : ease(.865, 1, travel)));
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [still]);
  return chapters;
}

function LensStage() {
  const [route, setRoute] = useState(routes[0]);
  const src = "/ride/" + route.id + ".jpg";
  const [amount, setAmount] = useState(50);
  const [manual, setManual] = useState(false);
  const split = { "--split": `${amount}%` } as CSSProperties;
  return (
    <section className="lens" id="lens" aria-labelledby="lens-title">
      <div className="section-shell">
        <header className="lens-heading">
          <div>
            <p className="overline"><i /> 02 / LENS COMPARISON</p>
            <h2 className="display" id="lens-title">PRIZM ROAD</h2>
          </div>
          <p className="lens-model">빛이 바뀌는 순간, <br />도로의 결을 읽다.</p>
        </header>
        <div className="routes" role="group" aria-label="주행 환경">
          {routes.map(item => <button key={item.id} type="button" aria-pressed={item===route}
            onClick={() => setRoute(item)}><item.Icon size={17}/>{item.name}</button>)}
        </div>
        <figure data-route={route.id}>
          <div className={manual ? "lens-stage manual" : "lens-stage"} style={split}>
            <img className="lens-base" src={src} alt={route.name + " 주행 중 라이더의 시야"} />
            <div className="lens-grade" aria-hidden="true"><img src={src} alt="" /></div>
            <div className="lens-labels" aria-hidden="true"><span>렌즈 미적용</span><span>렌즈 연출</span></div>
            <input
              type="range"
              className="lens-input"
              min={0}
              max={100}
              value={amount}
              aria-label="렌즈 비교선 위치"
              aria-valuetext={`렌즈 연출 영역 ${100 - amount}%`}
              onChange={event => {
                setManual(true);
                setAmount(event.currentTarget.valueAsNumber);
              }}
            />
            <div className="lens-divider" aria-hidden="true" />
            <span className="lens-thumb" aria-hidden="true"><MoveHorizontal size={24} /></span>
          </div>
          <figcaption>
            <span>색과 대비를 연출한 장면이며, 실제 렌즈 성능을 재현한 것은 아닙니다.</span>
            <button type="button" onClick={() => { setManual(true); setAmount(50); }}><RotateCcw size={14} /> 초기화</button>
          </figcaption>
        </figure>
      </div>
      <div className="ribbon" aria-hidden="true">
        <div>{Array.from({length: 7}, (_,i) => <span key={i}>OAKLEY <ChevronsRight /> ROAD CYCLING <ChevronsRight /></span>)}</div>
      </div>
    </section>
  );
}

function Sprint({still}: {still:boolean}) {
  return (
    <section id="sprint" className="sprint" aria-labelledby="sprint-title">
      <span className="target transition-target" id="transition" aria-hidden />
      <span className="target model-target" id="eyewear" aria-hidden />
      <div className="finish">
        <div className="attack">
          <img loading="lazy" decoding="async" src="/ride/sprint.jpg" alt="산악 도로의 코너를 빠르게 돌아 나오는 사이클 선수" />
          <div className="race-copy">
            <p className="overline"><i /> 03 / FINAL SPRINT</p>
            <h2 className="display" id="sprint-title"><span>FULL</span> <em>SEND.</em></h2>
            <p>커브를 벗어나, 전력으로.</p>
          </div>
        </div>
        <div className="slash" aria-hidden="true" />
        <div className="focus">
          <img loading="lazy" decoding="async" src="/ride/focus.jpg" alt="사이클 선수의 미러 렌즈에 비친 산악 도로" />
          <div className="race-copy">
            <p className="overline"><i /> OAKLEY / PRIZM ROAD</p>
            <h3 className="display">SPHAERA</h3>
            <p>시선은 이미 다음 코너에.</p>
          </div>
        </div>
        <ProductStage still={still} />
      </div>
    </section>
  );
}

export function App() {
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    // The initial fragment can land before React has mounted the chapters.
    const chapter = document.getElementById(location.hash.slice(1));
    if (chapter && window.scrollY === 0) chapter.scrollIntoView({behavior: "instant"});
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(preference.matches);
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  const still = reduced || paused;
  const chapters = useChapters(still);
  return (
    <>
      <a className="skip-link" href="#lens">렌즈 비교로 이동</a>
      <AudioButton />
      <main className={still ? "still" : undefined}>
        <RideHero still={still} toggleMotion={() => setPaused(!paused)} />
        <div ref={chapters}>
          <LensStage />
          <Sprint still={still} />
        </div>
      </main>
      <footer className="site-footer">
        <div className="section-shell footer-inner">
          <p><strong>OAKLEY /</strong><span>비공식 개인 포트폴리오 콘셉트</span></p>
          <div>
            <a href="https://www.oakley.com/en-us/product/W0OO9403?variant=888392619181" target="_blank" rel="noreferrer">제품 레퍼런스 <ArrowUpRight aria-hidden size={15} /></a>
            <a href="#ride">처음으로 <ArrowUp aria-hidden size={15} /></a>
          </div>
        </div>
      </footer>
    </>
  );
}
