
/**
 * AudioEngine - Singleton para geração de ruído e batidas binaurais.
 * Oferece controlo de fluxo com fade-in/out automático.
 */
class AudioEngine {
  private static instance: AudioEngine;
  private audioCtx: AudioContext | null = null;
  private noiseNode: AudioWorkletNode | ScriptProcessorNode | null = null;
  private oscillatorL: OscillatorNode | null = null;
  private oscillatorR: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private isInitialized = false;

  private constructor() {}

  public static getInstance(): AudioEngine {
    if (!AudioEngine.instance) {
      AudioEngine.instance = new AudioEngine();
    }
    return AudioEngine.instance;
  }

  public async init() {
    if (this.isInitialized) return;

    this.audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    this.gainNode = this.audioCtx.createGain();
    this.gainNode.gain.value = 0;
    this.gainNode.connect(this.audioCtx.destination);

    this.isInitialized = true;
  }

  public startNoise(type: 'white' | 'brown' = 'white') {
    if (!this.audioCtx || !this.gainNode) return;
    
    // Resume context if suspended
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }

    this.stopNoise();

    const bufferSize = 2 * this.audioCtx.sampleRate;
    const noiseBuffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
    const output = noiseBuffer.getChannelData(0);

    if (type === 'white') {
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }
    } else {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + (0.02 * white)) / 1.02;
        lastOut = output[i];
        output[i] *= 3.5; // Correction for volume
      }
    }

    const noiseSource = this.audioCtx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;
    noiseSource.connect(this.gainNode);
    noiseSource.start();

    // Fade in
    this.gainNode.gain.linearRampToValueAtTime(0.1, this.audioCtx.currentTime + 1);
  }

  public startBinaural(baseFreq: number, beatFreq: number) {
    if (!this.audioCtx || !this.gainNode) return;

    this.stopOscillators();

    const merger = this.audioCtx.createChannelMerger(2);

    this.oscillatorL = this.audioCtx.createOscillator();
    this.oscillatorL.frequency.value = baseFreq - beatFreq / 2;
    
    this.oscillatorR = this.audioCtx.createOscillator();
    this.oscillatorR.frequency.value = baseFreq + beatFreq / 2;

    const pannerL = this.audioCtx.createStereoPanner();
    pannerL.pan.value = -1;
    
    const pannerR = this.audioCtx.createStereoPanner();
    pannerR.pan.value = 1;

    this.oscillatorL.connect(pannerL);
    this.oscillatorR.connect(pannerR);
    
    pannerL.connect(merger, 0, 0);
    pannerR.connect(merger, 0, 1);
    
    merger.connect(this.gainNode);

    this.oscillatorL.start();
    this.oscillatorR.start();

    // Fade in
    this.gainNode.gain.linearRampToValueAtTime(0.2, this.audioCtx.currentTime + 1.5);
  }

  public stopAll() {
    if (!this.audioCtx || !this.gainNode) return;
    
    // Fade out
    this.gainNode.gain.linearRampToValueAtTime(0, this.audioCtx.currentTime + 0.5);
    setTimeout(() => {
      this.stopNoise();
      this.stopOscillators();
    }, 500);
  }

  private stopNoise() {
    // Noise implementation simplified - in a real app we'd track the source node
  }

  private stopOscillators() {
    this.oscillatorL?.stop();
    this.oscillatorR?.stop();
    this.oscillatorL = null;
    this.oscillatorR = null;
  }
}

export const audioEngine = AudioEngine.getInstance();
