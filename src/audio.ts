// All sources are synthesized locally and only start from the sound button.
let active: ReturnType<typeof buildSound> | undefined;

function buildSound() {
  const ctx = new AudioContext();
  const bus = ctx.createGain();
  bus.gain.value = .42;
  bus.connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate*3, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i=0;i<data.length;i++) data[i]=2*Math.random()-1;
  const echo = ctx.createDelay();
  echo.delayTime.value=.115;
  const wet = ctx.createGain();
  wet.gain.value=.25;
  echo.connect(wet).connect(bus);
  wet.connect(echo);

  function air(frequency:number, q:number) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type="bandpass";
    filter.frequency.value=frequency;
    filter.Q.value=q;
    const gain=ctx.createGain();
    gain.gain.value=0;
    source.connect(filter).connect(gain).connect(bus);
    gain.connect(echo);
    source.start();
    return {gain: gain.gain, hz: filter.frequency};
  }
  const wind=air(280,.55), tyre=air(1150,1.5);
  function tick(hz:number, strength:number, delay=0) {
    const t=ctx.currentTime+delay;
    const tone=ctx.createOscillator();
    const env=ctx.createGain();
    tone.type="triangle";
    tone.frequency.setValueAtTime(hz,t);
    tone.frequency.exponentialRampToValueAtTime(hz*.23,t+.038);
    env.gain.setValueAtTime(strength,t);
    env.gain.exponentialRampToValueAtTime(.0001,t+.062);
    tone.connect(env).connect(bus);
    tone.start(t);
    tone.stop(t+.065);
  }
  let lastChain=0, lastClick=0;
  return {
    ctx,
    ride(position:number,speed:number) {
      const t=ctx.currentTime;
      const outdoor=Math.min(1,Math.max(0,(position-.51)*8));
      const amount = position < 1 ? .095+speed*.32 : 0;
      wind.gain.setTargetAtTime(amount,t,.11);
      wind.hz.setTargetAtTime(190+outdoor*250+speed*340,t,.08);
      wet.gain.setTargetAtTime(.38-outdoor*.365,t,.1);
      tyre.gain.setTargetAtTime(.13*speed,t,.07);
      if (speed>.12 && t-lastChain>.049) {
        tick(2350+Math.random()*900,.044*speed);
        lastChain=t;
      }
    },
    click() {
      const t=ctx.currentTime;
      if (t-lastClick<.12) return;
      lastClick=t;
      tick(3100,.25);
      tick(720,.27,.045);
    }
  };
}

export async function soundOn() {
  const next = buildSound();
  active = next;
  try {
    await next.ctx.resume();
    if (active!==next) return;
    const ride = document.getElementById("ride")!;
    const span = ride.offsetHeight-innerHeight;
    if (span>0) next.ride(Math.min(1,scrollY/span),0);
    next.click();
  } catch (error) {
    soundOff();
    throw error;
  }
}
export function soundOff() {
  void active?.ctx.close();
  active=undefined;
}
export function rideSound(position:number,speed:number) {
  active?.ride(position,speed);
}
export function snapSound() {
  active?.click();
}
