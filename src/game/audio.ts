import type { EnemySoundClip } from '../types/game';

/**
 * Clean Web Audio 3D Positional Horror Engine + Multi-Clip Random Custom Monster Voices.
 * Zero harsh sawtooth/square buzzing drones!
 * Features:
 *  - Always-felt realistic lub-dub heartbeat that speeds up & gets louder as danger rises
 *  - Layered realistic player footsteps (heel thud + grit scuff) & landing impact
 *  - Per-enemy 3D HRTF positional footsteps synced to enemy movement speed
 *  - Per-enemy MULTIPLE uploaded audio clips spoken RANDOMLY while chasing through 3D HRTF space
 *  - Crisp pickup chimes, door unlock fanfare, spot sting & jumpscare impact
 */

interface EnemyAudioNode {
  panner: PannerNode;
  lastClipIdx: number;
  clipCooldown: number;
  stepTimer: number;
}

export class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private enemyNodes = new Map<string, EnemyAudioNode>();
  private decodedClipCache = new Map<string, AudioBuffer>();
  private decodingIds = new Set<string>();
  private initialized = false;
  private muted = false;
  private volume = 0.72;
  private heartbeatTimer = 0.6;
  private stepToggle = false;
  private noiseBuffer: AudioBuffer | null = null;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;
      master.connect(ctx.destination);
      this.masterGain = master;

      const sampleRate = ctx.sampleRate;
      const length = Math.floor(sampleRate * 1.5);
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;

      this.initialized = true;
    } catch {
      // Ignore audio init errors in restricted browsers
    }
  }

  public setVolume(volume: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public setPaused(paused: boolean): void {
    if (!this.masterGain || !this.ctx) return;
    const target = paused || this.muted ? 0 : this.volume;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
  }

  public async preloadClips(clips: EnemySoundClip[]): Promise<void> {
    if (!this.ctx) return;
    for (const clip of clips) {
      if (this.decodedClipCache.has(clip.id) || this.decodingIds.has(clip.id)) continue;
      this.decodingIds.add(clip.id);
      try {
        const res = await fetch(clip.dataUrl);
        const arrBuf = await res.arrayBuffer();
        const audioBuf = await this.ctx.decodeAudioData(arrBuf.slice(0));
        this.decodedClipCache.set(clip.id, audioBuf);
      } catch {
        // Skip undecodable audio clip safely
      } finally {
        this.decodingIds.delete(clip.id);
      }
    }
  }

  public updateListener(x: number, y: number, z: number, yaw: number): void {
    if (!this.ctx) return;
    const listener = this.ctx.listener;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const now = this.ctx.currentTime;

    if (listener.positionX) {
      listener.positionX.setTargetAtTime(x, now, 0.03);
      listener.positionY.setTargetAtTime(y, now, 0.03);
      listener.positionZ.setTargetAtTime(z, now, 0.03);
      listener.forwardX.setTargetAtTime(fx, now, 0.03);
      listener.forwardY.setTargetAtTime(0, now, 0.03);
      listener.forwardZ.setTargetAtTime(fz, now, 0.03);
      listener.upX.setTargetAtTime(0, now, 0.03);
      listener.upY.setTargetAtTime(1, now, 0.03);
      listener.upZ.setTargetAtTime(0, now, 0.03);
    }
  }

  public syncEnemySound(
    id: string,
    x: number,
    y: number,
    z: number,
    pitch = 1.0,
    activeIntensity = 0.7,
    dt = 0.016,
    clips?: EnemySoundClip[],
    intervalSec = 4.5,
    enemySpeed = 5.0,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    let node = this.enemyNodes.get(id);
    const now = this.ctx.currentTime;

    if (!node) {
      const panner = this.ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 3.2;
      panner.maxDistance = 32;
      panner.rolloffFactor = 1.55;
      panner.connect(this.masterGain);

      node = {
        panner,
        lastClipIdx: -1,
        clipCooldown: 1.4 + Math.random() * 2.2,
        stepTimer: 0.2 + Math.random() * 0.25,
      };
      this.enemyNodes.set(id, node);
    }

    if (node.panner.positionX) {
      node.panner.positionX.setTargetAtTime(x, now, 0.04);
      node.panner.positionY.setTargetAtTime(y, now, 0.04);
      node.panner.positionZ.setTargetAtTime(z, now, 0.04);
    }

    // 3D positional monster footsteps instead of continuous buzzing oscillators
    if (activeIntensity > 0.08 && enemySpeed > 0.8) {
      node.stepTimer -= dt;
      if (node.stepTimer <= 0) {
        const pace = Math.max(0.24, Math.min(0.62, 2.55 / Math.max(2.5, enemySpeed)));
        node.stepTimer = pace * (0.92 + Math.random() * 0.16);
        this.playSpatialFootstep(node.panner, activeIntensity, pitch);
      }
    }

    // Trigger random custom audio clip when enemy is within audible chase distance
    const hasCustomClips = Boolean(clips && clips.length > 0);
    if (hasCustomClips && clips && activeIntensity > 0.12) {
      node.clipCooldown -= dt;
      if (node.clipCooldown <= 0) {
        const nextIdx = this.pickRandomClipIndex(clips.length, node.lastClipIdx);
        node.lastClipIdx = nextIdx;
        const chosen = clips[nextIdx];
        const decoded = this.decodedClipCache.get(chosen.id);
        if (decoded) {
          this.playSpatialClip(decoded, node.panner, pitch, 0.9);
          const safeInterval = Math.max(1.8, intervalSec);
          node.clipCooldown = decoded.duration * 0.85 + safeInterval * (0.65 + Math.random() * 0.7);
        } else {
          void this.preloadClips(clips);
          node.clipCooldown = 1.5;
        }
      }
    }
  }

  private playSpatialFootstep(panner: PannerNode, intensity: number, pitch: number): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Heavy low thud
    const thudOsc = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thudOsc.type = 'sine';
    const baseFreq = (72 + Math.random() * 14) * Math.max(0.75, Math.min(1.25, pitch));
    thudOsc.frequency.setValueAtTime(baseFreq, now);
    thudOsc.frequency.exponentialRampToValueAtTime(30, now + 0.11);
    const vol = Math.min(0.45, 0.16 + intensity * 0.28);
    thudGain.gain.setValueAtTime(0.001, now);
    thudGain.gain.linearRampToValueAtTime(vol, now + 0.008);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    thudOsc.connect(thudGain);
    thudGain.connect(panner);
    thudOsc.start(now);
    thudOsc.stop(now + 0.15);

    // Subtle grit scuff
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 320 + Math.random() * 140;
    filter.Q.value = 1.8;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(vol * 0.38, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(panner);
    noise.start(now, Math.random() * 0.6, 0.1);
  }

  private pickRandomClipIndex(count: number, lastIdx: number): number {
    if (count <= 1) return 0;
    let idx = Math.floor(Math.random() * count);
    if (idx === lastIdx) {
      idx = (idx + 1 + Math.floor(Math.random() * (count - 1))) % count;
    }
    return idx;
  }

  private playSpatialClip(buffer: AudioBuffer, panner: PannerNode, pitch: number, gainLevel: number): void {
    if (!this.ctx) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = Math.max(0.6, Math.min(1.6, pitch));
      const clipGain = this.ctx.createGain();
      clipGain.gain.value = gainLevel;
      src.connect(clipGain);
      clipGain.connect(panner);
      src.start();
    } catch {
      // ignore playback failure
    }
  }

  public removeEnemySound(id: string): void {
    const node = this.enemyNodes.get(id);
    if (!node) return;
    try {
      node.panner.disconnect();
    } catch {
      // ignore
    }
    this.enemyNodes.delete(id);
  }

  public clearEnemySounds(): void {
    for (const id of Array.from(this.enemyNodes.keys())) {
      this.removeEnemySound(id);
    }
  }

  /**
   * Realistic dynamic heartbeat: subtle calm pulse at low tension, accelerating & pounding loudly during chases.
   */
  public tickDangerEffects(dangerLevel: number, dt: number): void {
    if (!this.ctx || !this.masterGain) return;
    const d = Math.max(0, Math.min(1, dangerLevel));

    // 1.32s calm heartbeat (~45 BPM subtle) -> 0.30s frantic sprint chase (~200 BPM)
    const beatInterval = Math.max(0.3, 1.28 - d * 0.96);
    this.heartbeatTimer -= dt;
    if (this.heartbeatTimer <= 0) {
      this.heartbeatTimer = beatInterval;
      const strength = 0.16 + d * 0.56;
      this.playHeartbeat(strength, d);
    }
  }

  private playHeartbeat(strength: number, dangerLevel: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 115 + dangerLevel * 65;
    lowpass.connect(this.masterGain);

    const triggerThump = (offset: number, startFreq: number, endFreq: number, vol: number, dur: number) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + offset + dur);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(vol, now + offset + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur + 0.04);
      osc.connect(gain);
      gain.connect(lowpass);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.06);
    };

    const dubGap = Math.max(0.11, 0.19 - dangerLevel * 0.06);
    // "LUB"
    triggerThump(0, 82 + dangerLevel * 12, 34, strength, 0.15);
    // "DUB"
    triggerThump(dubGap, 66 + dangerLevel * 10, 29, strength * 0.72, 0.13);
  }

  public playFootstep(sprinting: boolean, heavyLanding = false): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    this.stepToggle = !this.stepToggle;
    const footPitch = this.stepToggle ? 1.0 : 0.91;

    // 1. Crisp low heel-strike thump
    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = 'sine';
    const startFreq = (heavyLanding ? 105 : sprinting ? 96 : 78) * footPitch;
    thud.frequency.setValueAtTime(startFreq, now);
    thud.frequency.exponentialRampToValueAtTime(32, now + (heavyLanding ? 0.12 : 0.075));
    const thudVol = heavyLanding ? 0.34 : sprinting ? 0.24 : 0.14;
    thudGain.gain.setValueAtTime(0.001, now);
    thudGain.gain.linearRampToValueAtTime(thudVol, now + 0.006);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + (heavyLanding ? 0.14 : 0.085));
    thud.connect(thudGain);
    thudGain.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.16);

    // 2. Textured shoe-sole grit / carpet scuff
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const pitchVar = (0.9 + Math.random() * 0.22) * footPitch;
    filter.frequency.value = (heavyLanding ? 520 : sprinting ? 640 : 460) * pitchVar;
    filter.Q.value = 1.65;

    const gain = this.ctx.createGain();
    const vol = heavyLanding ? 0.36 : sprinting ? 0.26 : 0.16;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavyLanding ? 0.14 : 0.1));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 0.6, 0.16);
  }

  public playJump(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(195, now + 0.11);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playKeyPickup(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [587.3, 880, 1174.6];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.001, now + i * 0.06);
      gain.gain.linearRampToValueAtTime(0.18, now + i * 0.06 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.25);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.28);
    });
  }

  public playDoorUnlock(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freqs = [293.6, 369.9, 440, 587.3];
    freqs.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.001, now + i * 0.07);
      gain.gain.linearRampToValueAtTime(0.22, now + i * 0.07 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.65);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.7);
    });
  }

  public playSpotSting(pitch = 1): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(110 * pitch, now + 0.26);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playJumpscare(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.55, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    noise.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 1.0);

    for (const freq of [145, 311, 587, 932]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.62, now + 0.85);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.95);
    }
  }

  public dispose(): void {
    this.clearEnemySounds();
    this.decodedClipCache.clear();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
