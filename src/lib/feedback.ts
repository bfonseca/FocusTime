'use client';

let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;
let outputVolume: number | null = null;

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

/** Cria/retoma o AudioContext num gesto do utilizador (autoplay policy). */
export function unlockAudio() {
  const audio = ensureContext();
  if (!audio) return;
  if (audio.ctx.state === 'suspended') {
    void audio.ctx.resume().catch(() => {});
  }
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

/** Clique curto sintetizado (Web Audio API), sem assets externos. */
export function playClickSound() {
  const audio = ensureContext();
  if (!audio) return;
  try {
    if (audio.ctx.state === 'suspended') {
      void audio.ctx.resume().catch(() => {});
    }
    const now = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(now);
    osc.stop(now + 0.06);
  } catch {
    // Web Audio indisponível ou bloqueado
  }
}

/** Bipe de fim de contagem (duas notas) pela cadeia master partilhada. */
export function playChimeSound() {
  const audio = ensureContext();
  if (!audio) return;
  try {
    if (audio.ctx.state === 'suspended') {
      void audio.ctx.resume().catch(() => {});
    }
    const now = audio.ctx.currentTime;
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      const start = now + idx * 0.14;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start(start);
      osc.stop(start + 0.37);
    });
  } catch {
    // Web Audio indisponível ou bloqueado
  }
}
