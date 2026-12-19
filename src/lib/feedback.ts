'use client';

let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;
let outputVolume: number | null = null;
const contextCreatedListeners = new Set<() => void>();

const VOLUME_STORAGE_KEY = 'ft_sound_volume';
const DEFAULT_VOLUME = 0.6;

type WindowWithWebkitAudio = Window & {
  webkitAudioContext?: typeof AudioContext;
};

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_VOLUME;
  return Math.max(0, Math.min(1, value));
}

function loadVolume(): number {
  if (outputVolume !== null) return outputVolume;
  outputVolume = DEFAULT_VOLUME;
  try {
    const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        outputVolume = clampVolume(parsed > 1 ? parsed / 100 : parsed);
      }
    }
  } catch {
    // localStorage indisponível (modo privado)
  }
  return outputVolume;
}

/** Avisa quando o AudioContext é recriado (ex.: iOS fechou o contexto em segundo plano). */
export function onAudioContextCreated(listener: () => void): () => void {
  contextCreatedListeners.add(listener);
  return () => {
    contextCreatedListeners.delete(listener);
  };
}

function notifyAudioContextCreated() {
  for (const listener of contextCreatedListeners) {
    try {
      listener();
    } catch {
      // nunca deixar um listener impedir a criação do contexto
    }
  }
}

function resumeContext(ctx: AudioContext) {
  if (ctx.state === 'closed' || ctx.state === 'running') return;
  // No iOS o estado pode ser 'suspended' ou 'interrupted'. Qualquer um precisa de resume().
  try {
    void ctx.resume().catch(() => {});
  } catch {
    // ignorar
  }
}

/**
 * Contexto + cadeia de saída únicos (master gain -> compressor -> lowpass),
 * no mesmo espírito da Web Audio API do gerador de ambiente: o volume é
 * aplicado no master com curva quadrática (vol * vol) e suavizado com
 * setTargetAtTime para não haver estalidos ao arrastar a barra.
 */
function ensureContext(): { ctx: AudioContext; master: GainNode } | null {
  if (typeof window === 'undefined') return null;
  const volume = loadVolume();
  try {
    if (!audioContext || audioContext.state === 'closed') {
      const AudioCtor =
        window.AudioContext ?? (window as WindowWithWebkitAudio).webkitAudioContext;
      if (!AudioCtor) return null;
      audioContext = new AudioCtor();
      masterGain = audioContext.createGain();
      masterGain.gain.value = volume * volume;

      const comp = audioContext.createDynamicsCompressor();
      comp.threshold.value = -20;
      comp.knee.value = 24;
      comp.ratio.value = 3;
      comp.attack.value = 0.05;
      comp.release.value = 0.4;

      const top = audioContext.createBiquadFilter();
      top.type = 'lowpass';
      top.frequency.value = 7500;
      top.Q.value = 0.5;

      masterGain.connect(comp);
      comp.connect(top);
      top.connect(audioContext.destination);
      notifyAudioContextCreated();
    }
    if (!audioContext || !masterGain) return null;
    return { ctx: audioContext, master: masterGain };
  } catch {
    return null;
  }
}

/** Contexto + master gain partilhados (para o motor de ambiente e bipes). */
export function getAudioOutput(): { ctx: AudioContext; master: GainNode } | null {
  return ensureContext();
}

/**
 * Cria/retoma o AudioContext num gesto do utilizador (autoplay policy).
 * No iOS, um contexto interrompido após bloqueio/segunda app só volta a tocar
 * depois de resume() dentro de um gesto; por isso é chamado em cada pointerdown.
 */
export function unlockAudio() {
  const audio = ensureContext();
  if (!audio) return;
  const { ctx, master } = audio;
  if (ctx.state === 'running') return;
  try {
    // Pequeno buffer silencioso: em algumas versões do iOS ajuda a desbloquear
    // o contexto quando ainda está suspended/interrupted.
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(master);
    source.start(0);
  } catch {
    // ignorar
  }
  resumeContext(ctx);
}

/**
 * Retoma o contexto já existente sem o criar (usado em visibilitychange/pageshow/focus).
 * Se ainda não houver contexto, o próximo gesto do utilizador cria-o.
 */
export function resumeAudio() {
  if (!audioContext || audioContext.state === 'closed') return;
  resumeContext(audioContext);
}

/** Volume persistido (0..1). */
export function getSoundVolume(): number {
  return loadVolume();
}

/** Atualiza o volume (0..1), persiste e aplica no master gain. */
export function setSoundVolume(value: number) {
  const volume = clampVolume(value);
  outputVolume = volume;
  try {
    window.localStorage.setItem(VOLUME_STORAGE_KEY, String(Math.round(volume * 100)));
  } catch {
    // localStorage indisponível
  }
  if (audioContext && masterGain && audioContext.state !== 'closed') {
    try {
      masterGain.gain.setTargetAtTime(volume * volume, audioContext.currentTime, 0.08);
    } catch {
      masterGain.gain.value = volume * volume;
    }
  }
}

/** Haptic leve (Android/Chrome; iOS Safari não suporta Vibration API). */
export function triggerHaptic(durationMs = 8) {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(durationMs);
  } catch {
    // Ignorar bloqueios de vibração
  }
}

/**
 * Agenda um som só quando o contexto está a correr. Se estiver suspended/interrupted,
 * tenta resume() e só agenda se o contexto voltar a 'running' (evita sons atrasados
 * minutos mais tarde quando o iPhone desbloqueia).
 */
function scheduleWhenRunning(
  audio: { ctx: AudioContext; master: GainNode },
  schedule: (ctx: AudioContext, master: GainNode, now: number) => void
) {
  const run = () => {
    if (audio.ctx.state !== 'running') return;
    try {
      schedule(audio.ctx, audio.master, audio.ctx.currentTime);
    } catch {
      // Web Audio indisponível ou bloqueado
    }
  };
  if (audio.ctx.state === 'running') {
    run();
    return;
  }
  if (audio.ctx.state === 'closed') return;
  try {
    const resumed = audio.ctx.resume();
    if (resumed && typeof resumed.then === 'function') {
      void resumed.then(run).catch(() => {});
    }
  } catch {
    // ignorar
  }
}

/** Clique curto sintetizado (Web Audio API), sem assets externos. */
export function playClickSound() {
  const audio = ensureContext();
  if (!audio) return;
  scheduleWhenRunning(audio, (ctx, master, now) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.06);
  });
}

/** Sinal curto de aviso: a pausa está a terminar. */
export function playBreakCueSound() {
  const audio = ensureContext();
  if (!audio) return;
  scheduleWhenRunning(audio, (ctx, master, now) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.15);
  });
}

/** Bipe de fim de contagem (duas notas) pela cadeia master partilhada. */
export function playChimeSound() {
  const audio = ensureContext();
  if (!audio) return;
  scheduleWhenRunning(audio, (ctx, master, now) => {
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.14;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);
      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + 0.37);
    });
  });
}
