'use client';

import { getAudioOutput, onAudioContextCreated } from '@/lib/feedback';

interface Mood {
  name: string;
  desc: string;
  hue: number;
  bpm: number;
  beats: number;
  scale: number[];
  chords: { n: string; bass: number; pad: number[] }[];
}

type MoodKey = 'dawn' | 'dusk' | 'night';

interface Phrase {
  tpl: number[];
  idx: number[];
}

interface AmbientSession {
  ctx: AudioContext;
  out: GainNode;
  bus: GainNode;
  revIn: GainNode;
  delayIn: GainNode;
  dL: DelayNode;
  dR: DelayNode;
  noiseGain: GainNode;
  noiseStops: Array<() => void>;
  moodKey: MoodKey;
  chordIdx: number;
  phrase: Phrase | null;
  nextT: number;
  shuffleAt: number;
  playing: boolean;
  worker: Worker | null;
  timer: ReturnType<typeof setInterval> | null;
  workerUrl: string | null;
  resumeHandler: (() => void) | null;
}

// Cada ambiente: acordes (baixo e vozes em notas MIDI), escala pentatónica e andamento.
// (Só a parte de áudio do gerador; sem visualização nem interface.)
const MOODS: Record<MoodKey, Mood> = {
  dawn: {
    name: 'Amanhecer',
    desc: 'Ré maior, luminoso',
    hue: 15,
    bpm: 60,
    beats: 16,
    scale: [62, 64, 66, 69, 71, 74, 76, 78, 81],
    chords: [
      { n: 'Dmaj9', bass: 38, pad: [50, 57, 61, 64, 66] },
      { n: 'Bm9', bass: 35, pad: [54, 57, 61, 62, 66] },
      { n: 'Gmaj9', bass: 31, pad: [50, 54, 57, 59, 62] },
      { n: 'A6/9', bass: 33, pad: [52, 57, 59, 61, 64] },
    ],
  },
  dusk: {
    name: 'Entardecer',
    desc: 'Sol maior, morno',
    hue: 195,
    bpm: 56,
    beats: 16,
    scale: [67, 69, 71, 74, 76, 79, 81, 83, 86],
    chords: [
      { n: 'Gmaj9', bass: 31, pad: [50, 54, 57, 59, 62] },
      { n: 'Em9', bass: 40, pad: [55, 59, 62, 64, 66] },
      { n: 'Cmaj7', bass: 36, pad: [52, 55, 59, 62, 64] },
      { n: 'D6/9', bass: 38, pad: [50, 54, 57, 59, 64] },
    ],
  },
  night: {
    name: 'Noite',
    desc: 'Lá menor, profundo',
    hue: 250,
    bpm: 52,
    beats: 16,
    scale: [57, 60, 62, 64, 67, 69, 72, 74, 76],
    chords: [
      { n: 'Am9', bass: 33, pad: [52, 55, 59, 60, 64] },
      { n: 'Fmaj9', bass: 29, pad: [48, 57, 60, 64, 67] },
      { n: 'Cmaj7', bass: 36, pad: [52, 55, 59, 62, 64] },
      { n: 'G6', bass: 31, pad: [50, 55, 57, 59, 62] },
    ],
  },
};

const SHUFFLE_SECS = 180;

let session: AmbientSession | null = null;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function makeIR(ctx: AudioContext, sec: number, decay: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * sec);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const x = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      lp += 0.3 * (x - lp);
      d[i] = lp;
    }
  }
  return buf;
}

function setDelay(s: AmbientSession) {
  const beat = 60 / MOODS[s.moodKey].bpm;
  s.dL.delayTime.setTargetAtTime(beat * 0.75, s.ctx.currentTime, 0.2);
  s.dR.delayTime.setTargetAtTime(beat * 0.75, s.ctx.currentTime, 0.2);
}

function padVoice(s: AmbientSession, midi: number, t: number, dur: number) {
  const f = mtof(midi);
  const end = t + dur;
  const g = s.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.022, t + 4.5);
  g.gain.setValueAtTime(0.022, end);
  g.gain.linearRampToValueAtTime(0, end + 5);
  const filt = s.ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.Q.value = 0.5;
  filt.frequency.setValueAtTime(500, t);
  filt.frequency.linearRampToValueAtTime(950, t + dur / 2);
  filt.frequency.linearRampToValueAtTime(600, end + 5);
  const pan = s.ctx.createStereoPanner();
  pan.pan.value = rnd(-0.6, 0.6);
  const send = s.ctx.createGain();
  send.gain.value = 0.5;
  [-6, 0, 6].forEach((cents) => {
    const o = s.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = cents + rnd(-2, 2);
    o.connect(filt);
    o.start(t);
    o.stop(end + 5.2);
  });
  filt.connect(g);
  g.connect(pan);
  pan.connect(s.bus);
  pan.connect(send);
  send.connect(s.revIn);
}

function bassVoice(s: AmbientSession, midi: number, t: number, dur: number) {
  const end = t + dur;
  const f = mtof(midi);
  const g = s.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.2, t + 2.5);
  g.gain.setValueAtTime(0.2, end);
  g.gain.linearRampToValueAtTime(0, end + 4);
  const o = s.ctx.createOscillator();
  o.type = 'sine';
  o.frequency.value = f;
  const o2 = s.ctx.createOscillator();
  o2.type = 'triangle';
  o2.frequency.value = f * 2;
  const g2 = s.ctx.createGain();
  g2.gain.value = 0.18;
  o.connect(g);
  o2.connect(g2);
  g2.connect(g);
  g.connect(s.bus);
  o.start(t);
  o2.start(t);
  o.stop(end + 4.2);
  o2.stop(end + 4.2);
}

function pluck(s: AmbientSession, midi: number, t: number, vel: number) {
  const f = mtof(midi);
  const g = s.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vel, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
  const parts: [number, OscillatorType, number][] = [
    [1, 'sine', 1],
    [2, 'sine', 0.12],
    [3, 'sine', 0.025],
    [1, 'triangle', 0.12],
  ];
  parts.forEach(([mul, type, amp], i) => {
    const o = s.ctx.createOscillator();
    o.type = type;
    o.frequency.value = f * mul;
    if (i === 3) o.detune.value = 5;
    const a = s.ctx.createGain();
    a.gain.value = amp;
    o.connect(a);
    a.connect(g);
    o.start(t);
    o.stop(t + 4.6);
  });
  const pan = s.ctx.createStereoPanner();
  pan.pan.value = rnd(-0.3, 0.3);
  const rs = s.ctx.createGain();
  rs.gain.value = 0.7;
  const ds = s.ctx.createGain();
  ds.gain.value = 0.55;
  g.connect(pan);
  pan.connect(s.bus);
  pan.connect(rs);
  rs.connect(s.revIn);
  pan.connect(ds);
  ds.connect(s.delayIn);
}

function step(i: number, n: number): number {
  let d = pick([-2, -1, -1, 1, 1, 2]);
  if (i > n - 3) d = -Math.abs(d);
  if (i < 2) d = Math.abs(d);
  return Math.max(0, Math.min(n - 1, i + d));
}

function newPhrase(n: number): Phrase {
  const tpl = pick([
    [0, 1, 2.5, 4, 5, 6.5],
    [0, 1.5, 3, 4, 5.5, 7],
    [0, 2, 3, 4, 6, 7],
    [0, 1, 2, 3.5, 5, 6],
  ]);
  let i = 3 + Math.floor(Math.random() * 3);
  const idx = tpl.map(() => (i = step(i, n)));
  return { tpl, idx };
}

function mutate(p: Phrase, n: number, count: number): Phrase {
  const idx = p.idx.slice();
  for (let c = 0; c < count; c++) {
    const k = Math.floor(Math.random() * idx.length);
    idx[k] = step(idx[k], n);
  }
  return { tpl: p.tpl, idx };
}

function scheduleChord(s: AmbientSession, t: number): number {
  const m = MOODS[s.moodKey];
  const c = m.chords[s.chordIdx % m.chords.length];
  const beat = 60 / m.bpm;
  const dur = m.beats * beat;
  c.pad.forEach((n) => padVoice(s, n, t, dur));
  bassVoice(s, c.bass, t, dur);

  if (!s.phrase) s.phrase = newPhrase(m.scale.length);
  const rests = s.chordIdx % 4 === 3;
  for (let h = 0; h < 2; h++) {
    if (h === 1 && rests) continue;
    const ph = h === 0 ? s.phrase : mutate(s.phrase, m.scale.length, 2);
    ph.tpl.forEach((b, k) => {
      if (h === 1 && k === ph.tpl.length - 1 && Math.random() < 0.4) return;
      const tt = t + (h * 8 + b) * beat + rnd(-0.012, 0.02);
      const midi = m.scale[ph.idx[k]];
      pluck(s, midi, tt, rnd(0.07, 0.12));
    });
  }
  s.phrase = Math.random() < 0.3 ? newPhrase(m.scale.length) : mutate(s.phrase, m.scale.length, 1);

  s.chordIdx++;
  return dur;
}

function maybeShuffle(s: AmbientSession) {
  if (s.ctx.currentTime < s.shuffleAt) return;
  s.shuffleAt = s.ctx.currentTime + SHUFFLE_SECS;
  const keys = (Object.keys(MOODS) as MoodKey[]).filter((k) => k !== s.moodKey);
  const next = pick(keys);
  if (next === s.moodKey) return;
  s.moodKey = next;
  s.chordIdx = 0;
  s.phrase = null;
  setDelay(s);
}

function tick(s: AmbientSession) {
  if (!s.playing) return;
  maybeShuffle(s);
  while (s.nextT < s.ctx.currentTime + 3) s.nextT += scheduleChord(s, s.nextT);
}

function startTimer(s: AmbientSession) {
  try {
    const url = URL.createObjectURL(
      new Blob(['setInterval(()=>postMessage(0),250)'], { type: 'text/javascript' })
    );
    s.workerUrl = url;
    const worker = new Worker(url);
    worker.onmessage = () => tick(s);
    s.worker = worker;
  } catch {
    s.worker = null;
    s.timer = setInterval(() => tick(s), 250);
  }
}

function stopTimer(s: AmbientSession) {
  if (s.worker) {
    s.worker.terminate();
    s.worker = null;
  }
  if (s.workerUrl) {
    try {
      URL.revokeObjectURL(s.workerUrl);
    } catch {
      // ignorar
    }
    s.workerUrl = null;
  }
  if (s.timer) {
    clearInterval(s.timer);
    s.timer = null;
  }
}

function buildSession(ctx: AudioContext, master: GainNode): AmbientSession {
  const out = ctx.createGain();
  out.gain.value = 0;

  // Mesma afinação do ambiente original antes do master partilhado.
  const shelf = ctx.createBiquadFilter();
  shelf.type = 'highshelf';
  shelf.frequency.value = 2200;
  shelf.gain.value = -10;
  const top = ctx.createBiquadFilter();
  top.type = 'lowpass';
  top.frequency.value = 6000;
  top.Q.value = 0.5;
  out.connect(shelf);
  shelf.connect(top);
  top.connect(master);

  const bus = ctx.createGain();
  bus.connect(out);

  const conv = ctx.createConvolver();
  conv.buffer = makeIR(ctx, 4.5, 2.4);
  const revIn = ctx.createGain();
  revIn.connect(conv);
  const revOut = ctx.createGain();
  revOut.gain.value = 0.8;
  conv.connect(revOut);
  revOut.connect(out);

  // Eco ping-pong com realimentação suave
  const delayIn = ctx.createGain();
  const dL = ctx.createDelay(3);
  const dR = ctx.createDelay(3);
  const fb1 = ctx.createGain();
  const fb2 = ctx.createGain();
  fb1.gain.value = 0.5;
  fb2.gain.value = 0.5;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 1800;
  const pL = ctx.createStereoPanner();
  const pR = ctx.createStereoPanner();
  pL.pan.value = -0.6;
  pR.pan.value = 0.6;
  delayIn.connect(dL);
  dL.connect(fb1);
  fb1.connect(dR);
  dR.connect(fb2);
  fb2.connect(dL);
  dL.connect(pL);
  dR.connect(pR);
  pL.connect(tone);
  pR.connect(tone);
  const dOut = ctx.createGain();
  dOut.gain.value = 0.6;
  tone.connect(dOut);
  dOut.connect(out);
  dOut.connect(revIn);

  // Camada de ruído castanho, muito baixa, com respiração lenta — sempre ativa
  const len = ctx.sampleRate * 6;
  const nb = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = nb.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    }
  }
  const src = ctx.createBufferSource();
  src.buffer = nb;
  src.loop = true;
  const nlp = ctx.createBiquadFilter();
  nlp.type = 'lowpass';
  nlp.frequency.value = 450;
  const noiseGain = ctx.createGain();
  noiseGain.gain.value = 0.03;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.06;
  const lfoAmt = ctx.createGain();
  lfoAmt.gain.value = 0.01;
  lfo.connect(lfoAmt);
  lfoAmt.connect(noiseGain.gain);
  src.connect(nlp);
  nlp.connect(noiseGain);
  noiseGain.connect(out);
  src.start();
  lfo.start();

  const s: AmbientSession = {
    ctx,
    out,
    bus,
    revIn,
    delayIn,
    dL,
    dR,
    noiseGain,
    noiseStops: [
      () => src.stop(),
      () => lfo.stop(),
    ],
    moodKey: 'dawn',
    chordIdx: 0,
    phrase: null,
    nextT: ctx.currentTime + 0.3,
    shuffleAt: ctx.currentTime + SHUFFLE_SECS,
    playing: true,
    worker: null,
    timer: null,
    workerUrl: null,
    resumeHandler: null,
  };
  setDelay(s);
  return s;
}

/** Liberta os nós e temporizadores de uma sessão de ambiente. */
function disposeSession(s: AmbientSession, fade: boolean) {
  s.playing = false;
  stopTimer(s);
  if (s.resumeHandler) {
    document.removeEventListener('pointerdown', s.resumeHandler);
    s.resumeHandler = null;
  }
  if (!fade) {
    for (const stop of s.noiseStops) {
      try {
        stop();
      } catch {
        // já parado
      }
    }
    try {
      s.out.disconnect();
    } catch {
      // já desligado
    }
    return;
  }
  try {
    s.out.gain.setTargetAtTime(0, s.ctx.currentTime, 0.35);
  } catch {
    // ignorar
  }
  window.setTimeout(() => {
    for (const stop of s.noiseStops) {
      try {
        stop();
      } catch {
        // já parado
      }
    }
  }, 400);
  window.setTimeout(() => {
    try {
      s.out.disconnect();
    } catch {
      // já desligado
    }
  }, 1500);
}

/** Arranca o ambiente generativo (Web Audio API) ligado ao master partilhado. */
export function startAmbientAudio() {
  if (typeof window === 'undefined') return;
  const audio = getAudioOutput();
  if (!audio) return;
  // O contexto pode ter sido recriado pelo unlockAudio (ex.: iOS fechou o
  // contexto antigo); nesse caso a sessão antiga está ligada a um contexto morto.
  if (session) {
    if (session.ctx === audio.ctx && session.ctx.state !== 'closed') return;
    disposeSession(session, false);
    session = null;
  }
  // Um listener de recriação pode já ter construído a sessão nova.
  if (session) return;
  const { ctx, master } = audio;
  try {
    if (ctx.state !== 'running') {
      void ctx.resume().catch(() => {});
    }
    const s = buildSession(ctx, master);
    session = s;
    s.out.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
    tick(s);
    startTimer(s);
    // Se o contexto ainda não estiver a correr, qualquer toque/clique em
    // qualquer sítio (inclusive depois de uma interrupção do iOS) retoma-o.
    if (ctx.state !== 'running') {
      const resume = () => {
        if (ctx.state === 'closed') {
          startAmbientAudio();
          return;
        }
        void ctx.resume().catch(() => {});
      };
      s.resumeHandler = resume;
      document.addEventListener('pointerdown', resume);
    }
  } catch {
    stopAmbientAudio();
  }
}

/** Para o ambiente com fade suave e liberta os nós/temporizadores. */
export function stopAmbientAudio() {
  const s = session;
  if (!s) return;
  session = null;
  disposeSession(s, true);
}

export function isAmbientAudioPlaying(): boolean {
  return session !== null;
}

// Se o AudioContext for recriado (ficou 'closed' e o próximo gesto criou outro),
// reconstrói o ambiente no contexto novo enquanto a contagem ainda o pede.
onAudioContextCreated(() => {
  const s = session;
  if (!s) return;
  const wasPlaying = s.playing;
  session = null;
  disposeSession(s, false);
  if (wasPlaying) startAmbientAudio();
});
