import type { AmbientMood, CharacterArchetype, SfxType } from '../types/studio';

export class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private customGain: GainNode | null = null;
  private captureDest: MediaStreamAudioDestinationNode | null = null;
  private voiceAnalyser: AnalyserNode | null = null;
  private voiceAnalyserData: Uint8Array<ArrayBuffer> | null = null;

  private droneNodes: AudioNode[] = [];
  private isDroneRunning = false;
  private currentAmbientMood: AmbientMood = 'horror-drone';

  private customAudioBuffer: AudioBuffer | null = null;
  private customAudioSource: AudioBufferSourceNode | null = null;

  private slideVoiceBuffers: Map<string, AudioBuffer> = new Map();
  private activeVoiceSource: AudioBufferSourceNode | null = null;

  private storyNarrationBuffer: AudioBuffer | null = null;
  private storyNarrationSource: AudioBufferSourceNode | null = null;

  private muted = false;
  private voiceVolume = 1.0;
  private droneVolume = 0.34;
  private sfxVolume = 0.72;
  private customVolume = 0.85;

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.voiceGain = this.ctx.createGain();
      this.droneGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.customGain = this.ctx.createGain();
      this.captureDest = this.ctx.createMediaStreamDestination();

      this.voiceGain.connect(this.masterGain);
      this.voiceAnalyser = this.ctx.createAnalyser();
      this.voiceAnalyser.fftSize = 256;
      this.voiceAnalyser.smoothingTimeConstant = 0.55;
      this.voiceAnalyserData = new Uint8Array(new ArrayBuffer(this.voiceAnalyser.fftSize));
      this.voiceGain.connect(this.voiceAnalyser);

      this.droneGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.customGain.connect(this.masterGain);

      this.masterGain.connect(this.ctx.destination);
      this.masterGain.connect(this.captureDest);

      this.applyVolumes();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  public getCaptureStream(): MediaStream | null {
    this.ensureContext();
    return this.captureDest ? this.captureDest.stream : null;
  }

  public getVoiceEnergy(): number {
    if (!this.voiceAnalyser || !this.voiceAnalyserData || this.muted) return 0;
    this.voiceAnalyser.getByteTimeDomainData(this.voiceAnalyserData);
    let sumSq = 0;
    for (let i = 0; i < this.voiceAnalyserData.length; i++) {
      const norm = (this.voiceAnalyserData[i] - 128) / 128;
      sumSq += norm * norm;
    }
    const rms = Math.sqrt(sumSq / this.voiceAnalyserData.length);
    return Math.min(1, rms * 3.8);
  }

  public setVolumes(opts: {
    muted: boolean;
    voiceVolume: number;
    ambientDroneVolume: number;
    sfxVolume: number;
    customAudioVolume: number;
  }) {
    this.muted = opts.muted;
    this.voiceVolume = opts.voiceVolume;
    this.droneVolume = opts.ambientDroneVolume;
    this.sfxVolume = opts.sfxVolume;
    this.customVolume = opts.customAudioVolume;
    this.applyVolumes();
  }

  private applyVolumes() {
    if (
      !this.ctx ||
      !this.masterGain ||
      !this.voiceGain ||
      !this.droneGain ||
      !this.sfxGain ||
      !this.customGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.04);
    this.voiceGain.gain.setTargetAtTime(this.voiceVolume * 1.15, now, 0.04);
    this.droneGain.gain.setTargetAtTime(this.droneVolume * 0.3, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.85, now, 0.04);
    this.customGain.gain.setTargetAtTime(this.customVolume, now, 0.05);
  }

  private async decodeBase64Wav(base64Wav: string): Promise<AudioBuffer> {
    const ctx = this.ensureContext();
    const binaryString = atob(base64Wav);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return ctx.decodeAudioData(bytes.buffer.slice(0));
  }

  public async setStoryNarrationBase64(base64Wav: string): Promise<number> {
    const decoded = await this.decodeBase64Wav(base64Wav);
    this.storyNarrationBuffer = decoded;
    return decoded.duration;
  }

  public hasStoryNarration(): boolean {
    return this.storyNarrationBuffer !== null;
  }

  public getStoryNarrationDuration(): number | null {
    return this.storyNarrationBuffer ? this.storyNarrationBuffer.duration : null;
  }

  public clearStoryNarration() {
    this.stopStoryNarration();
    this.storyNarrationBuffer = null;
  }

  public startStoryNarration(offsetSeconds = 0) {
    this.stopStoryNarration();
    if (!this.storyNarrationBuffer) return;
    const ctx = this.ensureContext();
    if (!this.voiceGain) return;

    if (offsetSeconds >= this.storyNarrationBuffer.duration - 0.05) return;

    const startSource = () => {
      if (!this.storyNarrationBuffer || !this.voiceGain || !this.ctx) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.storyNarrationBuffer;
      src.connect(this.voiceGain);
      src.start(0, Math.max(0, offsetSeconds));
      this.storyNarrationSource = src;
    };

    if (ctx.state === 'suspended') {
      ctx.resume().then(startSource).catch(() => {});
    } else {
      startSource();
    }
  }

  public stopStoryNarration() {
    if (this.storyNarrationSource) {
      try {
        this.storyNarrationSource.stop();
        this.storyNarrationSource.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.storyNarrationSource = null;
    }
  }

  public async setSlideVoiceBase64(slideId: string, base64Wav: string): Promise<number> {
    const decoded = await this.decodeBase64Wav(base64Wav);
    this.slideVoiceBuffers.set(slideId, decoded);
    return decoded.duration;
  }

  public hasSlideVoice(slideId: string): boolean {
    return this.slideVoiceBuffers.has(slideId);
  }

  public getSlideVoiceDuration(slideId: string): number | null {
    const buf = this.slideVoiceBuffers.get(slideId);
    return buf ? buf.duration : null;
  }

  public clearSlideVoice(slideId: string) {
    this.slideVoiceBuffers.delete(slideId);
  }

  public playSlideVoice(slideId: string, offsetSeconds = 0) {
    this.stopSlideVoice();
    const buffer = this.slideVoiceBuffers.get(slideId);
    if (!buffer) return;
    const ctx = this.ensureContext();
    if (!this.voiceGain) return;

    if (offsetSeconds >= buffer.duration - 0.05) return;

    const startSource = () => {
      if (!this.voiceGain || !this.ctx) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(this.voiceGain);
      src.start(0, Math.max(0, offsetSeconds));
      this.activeVoiceSource = src;
    };

    if (ctx.state === 'suspended') {
      ctx.resume().then(startSource).catch(() => {});
    } else {
      startSource();
    }
  }

  public stopSlideVoice() {
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.stop();
        this.activeVoiceSource.disconnect();
      } catch {
        // Ignore already stopped voice source
      }
      this.activeVoiceSource = null;
    }
  }

  // Optional Device/Android Khmer TTS (Web Speech API km-KH) when user enables it
  public speakDeviceKhmerSlide(text: string, archetype: CharacterArchetype = 'narrator') {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const cleanText = text.trim();
    if (!cleanText) return;

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.lang = 'km-KH';
      utter.volume = Math.max(0, Math.min(1, this.voiceVolume));

      // Tune pitch & speaking pace per character archetype (Male/Female/Young/Old/Child)
      const tuning: Record<CharacterArchetype, { pitch: number; rate: number }> = {
        narrator: { pitch: 0.94, rate: 0.96 },
        male_young: { pitch: 0.98, rate: 1.02 },
        male_old: { pitch: 0.74, rate: 0.86 },
        female_young: { pitch: 1.24, rate: 1.0 },
        female_old: { pitch: 1.02, rate: 0.88 },
        child: { pitch: 1.48, rate: 1.05 },
        ghost_female: { pitch: 1.15, rate: 0.78 },
        king: { pitch: 0.82, rate: 0.9 },
        queen: { pitch: 1.18, rate: 0.94 },
        monster_giant: { pitch: 0.62, rate: 0.82 },
      };
      const profile = tuning[archetype] || tuning.narrator;
      utter.pitch = profile.pitch;
      utter.rate = profile.rate;

      const voices = window.speechSynthesis.getVoices();
      const khmerVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('km')) ||
        voices.find((v) => v.name.toLowerCase().includes('khmer'));
      if (khmerVoice) {
        utter.voice = khmerVoice;
      }

      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speechSynthesis errors on unsupported browsers
    }
  }

  public stopDeviceKhmer() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  public startAmbientDrone(mood: AmbientMood = this.currentAmbientMood) {
    if (mood === 'none') {
      this.stopAmbientDrone();
      this.currentAmbientMood = 'none';
      return;
    }

    if (this.isDroneRunning && this.currentAmbientMood === mood) return;
    if (this.isDroneRunning) {
      this.stopAmbientDrone();
    }

    const ctx = this.ensureContext();
    if (!this.droneGain) return;
    this.currentAmbientMood = mood;

    if (mood === 'warm-calm' || mood === 'clean-focus') {
      // Gentle harmonic ambient pad suitable for general stories, education, romance, motivation
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = mood === 'warm-calm' ? 520 : 420;
      filter.Q.value = 0.8;

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.12;
      lfoGain.gain.value = 95;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      // Warm Cmaj9 / Am9 gentle chord frequencies (low octave, airy sine + triangle blend)
      const freqs =
        mood === 'warm-calm'
          ? [130.81, 196.0, 246.94, 293.66] // C3, G3, B3, D4
          : [146.83, 220.0, 293.66]; // D3, A3, D4 clean open fifth

      const nodes: AudioNode[] = [lfo, lfoGain, filter];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        g.gain.value = idx === 0 ? 0.3 : 0.14;
        osc.connect(g);
        g.connect(filter);
        osc.start();
        nodes.push(osc, g);
      });

      filter.connect(this.droneGain);
      lfo.start();

      this.droneNodes = nodes;
      this.isDroneRunning = true;
      return;
    }

    // Eerie dark ambient drone for horror / mystery stories
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 185;
    filter.Q.value = 3.2;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 75;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.value = 46;

    const darkOsc1 = ctx.createOscillator();
    darkOsc1.type = 'sawtooth';
    darkOsc1.frequency.value = 65.4;

    const darkOsc2 = ctx.createOscillator();
    darkOsc2.type = 'triangle';
    darkOsc2.frequency.value = 92.5;

    const oscGain1 = ctx.createGain();
    oscGain1.gain.value = 0.32;
    const oscGain2 = ctx.createGain();
    oscGain2.gain.value = 0.24;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.65;

    subOsc.connect(subGain);
    subGain.connect(this.droneGain);

    darkOsc1.connect(oscGain1);
    darkOsc2.connect(oscGain2);
    oscGain1.connect(filter);
    oscGain2.connect(filter);
    filter.connect(this.droneGain);

    lfo.start();
    subOsc.start();
    darkOsc1.start();
    darkOsc2.start();

    this.droneNodes = [lfo, lfoGain, subOsc, subGain, darkOsc1, darkOsc2, oscGain1, oscGain2, filter];
    this.isDroneRunning = true;
  }

  public stopAmbientDrone() {
    if (!this.isDroneRunning) return;
    for (const node of this.droneNodes) {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.droneNodes = [];
    this.isDroneRunning = false;
  }

  public async loadCustomAudioFile(file: File): Promise<number> {
    const ctx = this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    this.customAudioBuffer = await ctx.decodeAudioData(arrayBuffer);
    return this.customAudioBuffer.duration;
  }

  public clearCustomAudio() {
    this.stopCustomAudio();
    this.customAudioBuffer = null;
  }

  public startCustomAudio(offsetSeconds: number) {
    this.stopCustomAudio();
    if (!this.customAudioBuffer) return;
    const ctx = this.ensureContext();
    if (!this.customGain) return;

    const src = ctx.createBufferSource();
    src.buffer = this.customAudioBuffer;
    src.connect(this.customGain);
    const safeOffset = Math.max(0, offsetSeconds % Math.max(0.1, this.customAudioBuffer.duration));
    src.start(0, safeOffset);
    this.customAudioSource = src;
  }

  public stopCustomAudio() {
    if (this.customAudioSource) {
      try {
        this.customAudioSource.stop();
        this.customAudioSource.disconnect();
      } catch {
        // Ignore
      }
      this.customAudioSource = null;
    }
  }

  public triggerSfx(type: SfxType) {
    if (type === 'none') return;
    const ctx = this.ensureContext();
    if (!this.sfxGain) return;

    const now = ctx.currentTime;

    switch (type) {
      case 'chime':
        this.playSoftChime(ctx, this.sfxGain, now);
        break;
      case 'whoosh':
        this.playSmoothWhoosh(ctx, this.sfxGain, now);
        break;
      case 'pop':
        this.playCleanPop(ctx, this.sfxGain, now);
        break;
      case 'knock':
        this.playKnockSequence(ctx, this.sfxGain, now);
        break;
      case 'phone':
        this.playVintagePhone(ctx, this.sfxGain, now);
        break;
      case 'creak':
        this.playDoorCreak(ctx, this.sfxGain, now);
        break;
      case 'sting':
        this.playHorrorSting(ctx, this.sfxGain, now);
        break;
      case 'heartbeat':
        this.playHeartbeat(ctx, this.sfxGain, now);
        break;
      case 'blackout':
        this.playBlackout(ctx, this.sfxGain, now);
        break;
      case 'whisper':
        this.playGhostWhisper(ctx, this.sfxGain, now);
        break;
    }
  }

  private playSoftChime(ctx: AudioContext, dest: AudioNode, startTime: number) {
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 warm chime
    notes.forEach((freq, idx) => {
      const t = startTime + idx * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.1);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 1.15);
    });
  }

  private playSmoothWhoosh(ctx: AudioContext, dest: AudioNode, startTime: number) {
    const duration = 0.55;
    const len = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(220, startTime);
    filter.frequency.exponentialRampToValueAtTime(1200, startTime + 0.22);
    filter.frequency.exponentialRampToValueAtTime(260, startTime + duration);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(0.32, startTime + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    noise.start(startTime);
  }

  private playCleanPop(ctx: AudioContext, dest: AudioNode, startTime: number) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, startTime);
    osc.frequency.exponentialRampToValueAtTime(760, startTime + 0.075);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(0.36, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.14);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 0.15);
  }

  private playKnockSequence(ctx: AudioContext, dest: AudioNode, startTime: number) {
    // 3 hollow heavy wooden door knocks + faint hallway echoes
    const knockTimes = [0.25, 0.95, 1.65];
    for (const offset of knockTimes) {
      this.singleWoodKnock(ctx, dest, startTime + offset, 1.0);
      this.singleWoodKnock(ctx, dest, startTime + offset + 0.14, 0.25);
    }
  }

  private singleWoodKnock(ctx: AudioContext, dest: AudioNode, time: number, intensity: number) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, time);
    osc.frequency.exponentialRampToValueAtTime(52, time + 0.12);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(210, time);
    filter.Q.value = 1.8;

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.95 * intensity, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(time);
    osc.stop(time + 0.18);

    // Subtle crisp wood transient noise
    const noiseLen = Math.floor(ctx.sampleRate * 0.05);
    const buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (noiseLen * 0.22));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.value = 650;
    const nGain = ctx.createGain();
    nGain.gain.value = 0.45 * intensity;
    noise.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(dest);
    noise.start(time);
  }

  private playVintagePhone(ctx: AudioContext, dest: AudioNode, startTime: number) {
    // Classic dual-tone rotary bell ring burst x2
    const bursts = [0.1, 1.4];
    for (const burstOffset of bursts) {
      const t0 = startTime + burstOffset;
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const ringMod = ctx.createOscillator();
      const ringModGain = ctx.createGain();
      const env = ctx.createGain();

      oscA.type = 'sine';
      oscB.type = 'triangle';
      oscA.frequency.value = 940;
      oscB.frequency.value = 1180;

      ringMod.type = 'sine';
      ringMod.frequency.value = 22;
      ringModGain.gain.value = 0.28;

      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.32, t0 + 0.04);
      env.gain.setValueAtTime(0.32, t0 + 0.82);
      env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.92);

      ringMod.connect(ringModGain);
      ringModGain.connect(env.gain);

      oscA.connect(env);
      oscB.connect(env);
      env.connect(dest);

      oscA.start(t0);
      oscB.start(t0);
      ringMod.start(t0);

      oscA.stop(t0 + 0.95);
      oscB.stop(t0 + 0.95);
      ringMod.stop(t0 + 0.95);
    }
  }

  private playDoorCreak(ctx: AudioContext, dest: AudioNode, startTime: number) {
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(195, startTime);
    osc.frequency.linearRampToValueAtTime(340, startTime + 0.7);
    osc.frequency.linearRampToValueAtTime(255, startTime + 1.45);

    lfo.type = 'sine';
    lfo.frequency.value = 18;
    lfoGain.gain.value = 26;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filter.type = 'bandpass';
    filter.frequency.value = 720;
    filter.Q.value = 6.5;

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(0.28, startTime + 0.25);
    gain.gain.linearRampToValueAtTime(0.18, startTime + 1.1);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 1.55);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    lfo.start(startTime);
    osc.stop(startTime + 1.6);
    lfo.stop(startTime + 1.6);
  }

  private playHorrorSting(ctx: AudioContext, dest: AudioNode, startTime: number) {
    // Eerie high dissonant minor-second violin/metal cluster + deep sub hit
    const freqs = [587.3, 622.25, 830.6, 1174.6];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, startTime);
      osc.frequency.linearRampToValueAtTime(f * 0.97, startTime + 2.1);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = f * 1.1;
      filter.Q.value = 4;

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(0.11, startTime + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 2.2);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      osc.start(startTime);
      osc.stop(startTime + 2.25);
    }

    // Sub impact boom
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, startTime);
    sub.frequency.exponentialRampToValueAtTime(32, startTime + 1.4);
    subGain.gain.setValueAtTime(0.65, startTime);
    subGain.gain.exponentialRampToValueAtTime(0.001, startTime + 1.5);
    sub.connect(subGain);
    subGain.connect(dest);
    sub.start(startTime);
    sub.stop(startTime + 1.55);
  }

  private playHeartbeat(ctx: AudioContext, dest: AudioNode, startTime: number) {
    const beats = [0.05, 0.95, 1.85, 2.7];
    for (let i = 0; i < beats.length; i++) {
      const t = startTime + beats[i];
      this.heartThump(ctx, dest, t, 0.72);
      this.heartThump(ctx, dest, t + 0.22, 0.48);
    }
  }

  private heartThump(ctx: AudioContext, dest: AudioNode, time: number, level: number) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(72, time);
    osc.frequency.exponentialRampToValueAtTime(34, time + 0.16);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + 0.22);
  }

  private playBlackout(ctx: AudioContext, dest: AudioNode, startTime: number) {
    // Electrical breaker snap + downward transformer hum
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, startTime);
    osc.frequency.exponentialRampToValueAtTime(28, startTime + 0.95);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, startTime);
    filter.frequency.exponentialRampToValueAtTime(90, startTime + 0.95);

    gain.gain.setValueAtTime(0.5, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 1.0);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 1.05);
  }

  private playGhostWhisper(ctx: AudioContext, dest: AudioNode, startTime: number) {
    // Eerie breathy spectral wind sweep
    const duration = 2.0;
    const len = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, startTime);
    filter.frequency.exponentialRampToValueAtTime(1450, startTime + 0.9);
    filter.frequency.exponentialRampToValueAtTime(620, startTime + duration);
    filter.Q.value = 5.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(0.55, startTime + 0.65);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    noise.start(startTime);
  }
}
