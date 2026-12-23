import type { EnemySoundClip, FootstepSurface } from '../types/game';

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
  spotCooldown: number;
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

  private ensureEnemyNode(id: string, x: number, y: number, z: number): EnemyAudioNode | null {
    if (!this.ctx || !this.masterGain) return null;
    let node = this.enemyNodes.get(id);
    const now = this.ctx.currentTime;

    if (!node) {
      const panner = this.ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 3.8;
      panner.maxDistance = 46;
      panner.rolloffFactor = 1.4;
      panner.connect(this.masterGain);

      node = {
        panner,
        lastClipIdx: -1,
        clipCooldown: 1.8 + Math.random() * 2.2,
        spotCooldown: 0,
        stepTimer: 0.2 + Math.random() * 0.25,
      };
      this.enemyNodes.set(id, node);
    }

    if (node.panner.positionX) {
      node.panner.positionX.setTargetAtTime(x, now, 0.04);
      node.panner.positionY.setTargetAtTime(y, now, 0.04);
      node.panner.positionZ.setTargetAtTime(z, now, 0.04);
    }
    return node;
  }

  /**
   * Immediately plays one of the entity's uploaded sound clips in 3D HRTF space
   * the moment it acquires line-of-sight on the player. Falls back to the
   * subtle spot sting only if no uploaded clips exist or while decoding.
   */
  public playEnemySpotSound(
    id: string,
    x: number,
    y: number,
    z: number,
    clips?: EnemySoundClip[],
    pitch = 1.0,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const node = this.ensureEnemyNode(id, x, y, z);
    if (!node) return;
    if (node.spotCooldown > 0) return;

    if (clips && clips.length > 0) {
      const nextIdx = this.pickRandomClipIndex(clips.length, node.lastClipIdx);
      node.lastClipIdx = nextIdx;
      const chosen = clips[nextIdx];
      const decoded = this.decodedClipCache.get(chosen.id);
      if (decoded) {
        this.playSpatialClip(decoded, node.panner, pitch, 1.0);
        node.spotCooldown = 2.6;
        node.clipCooldown = Math.max(node.clipCooldown, decoded.duration + 1.8);
        return;
      }
      // Kick off decode so subsequent sightings speak immediately
      void this.preloadClips(clips);
    }

    node.spotCooldown = 2.2;
    this.playSpotSting(pitch);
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
    const node = this.ensureEnemyNode(id, x, y, z);
    if (!node) return;

    node.spotCooldown = Math.max(0, node.spotCooldown - dt);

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
   * Realistic dynamic heartbeat:
   * - Calm distant pulse: low warm ~62Hz thump every ~1.25s
   * - Monster closing in: pitch climbs clearly higher (62Hz -> 122Hz+),
   *   multi-harmonic chest resonance warms up, tempo races to ~0.26s, and volume swells strongly.
   */
  public tickDangerEffects(dangerLevel: number, dt: number): void {
    if (!this.ctx || !this.masterGain) return;
    const d = Math.max(0, Math.min(1, dangerLevel));

    // Exponentially tighter pacing so close chases feel frantic
    const beatInterval = Math.max(0.26, 1.24 - Math.pow(d, 0.85) * 0.98);
    this.heartbeatTimer -= dt;
    if (this.heartbeatTimer <= 0) {
      this.heartbeatTimer = beatInterval;
      const strength = 0.2 + Math.pow(d, 0.9) * 0.65;
      this.playHeartbeat(strength, d);
    }
  }

  private playHeartbeat(strength: number, dangerLevel: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    // Opens filter higher as danger climbs so the beat sounds crisper and higher in the chest
    lowpass.frequency.value = 128 + dangerLevel * 185;
    lowpass.Q.value = 2.2 + dangerLevel * 1.4;
    lowpass.connect(this.masterGain);

    const triggerThump = (offset: number, startFreq: number, endFreq: number, vol: number, dur: number) => {
      const t0 = now + offset;
      // Primary chest cavity fundamental
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, t0);
      osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur + 0.045);
      osc.connect(gain);
      gain.connect(lowpass);
      osc.start(t0);
      osc.stop(t0 + dur + 0.06);

      // Warm upper chest harmonic (makes heartbeat feel fuller & noticeably higher as danger rises)
      const hOsc = this.ctx!.createOscillator();
      const hGain = this.ctx!.createGain();
      hOsc.type = 'triangle';
      hOsc.frequency.setValueAtTime(startFreq * 1.92, t0);
      hOsc.frequency.exponentialRampToValueAtTime(endFreq * 1.65, t0 + dur * 0.72);
      hGain.gain.setValueAtTime(0.001, t0);
      hGain.gain.linearRampToValueAtTime(vol * (0.14 + dangerLevel * 0.28), t0 + 0.01);
      hGain.gain.exponentialRampToValueAtTime(0.001, t0 + dur * 0.75);
      hOsc.connect(hGain);
      hGain.connect(lowpass);
      hOsc.start(t0);
      hOsc.stop(t0 + dur + 0.02);
    };

    const pitchClimb = dangerLevel * 44; // +44Hz rise right when monster is on top of you!
    const dubGap = Math.max(0.095, 0.19 - dangerLevel * 0.085);
    // "LUB"
    triggerThump(0, 74 + pitchClimb, 36 + pitchClimb * 0.42, strength, 0.145);
    // "DUB"
    triggerThump(dubGap, 62 + pitchClimb * 0.92, 31 + pitchClimb * 0.38, strength * 0.78, 0.12);
  }

  public playFootstep(sprinting: boolean, heavyLanding = false, surface: FootstepSurface = 'concrete'): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    this.stepToggle = !this.stepToggle;
    const lrPitch = this.stepToggle ? 1.03 : 0.92;

    // Surface acoustic profiles (heel resonance, scuff band, splash/creak accent)
    const profiles: Record<FootstepSurface, { heelFreq: number; scuffFreq: number; scuffQ: number; toeDelay: number; toeVol: number; wet: boolean }> = {
      carpet: { heelFreq: 68, scuffFreq: 310, scuffQ: 1.2, toeDelay: 0.055, toeVol: 0.12, wet: false },
      water_tile: { heelFreq: 105, scuffFreq: 1280, scuffQ: 2.2, toeDelay: 0.05, toeVol: 0.26, wet: true },
      marble: { heelFreq: 132, scuffFreq: 1450, scuffQ: 3.1, toeDelay: 0.048, toeVol: 0.24, wet: false },
      wood: { heelFreq: 112, scuffFreq: 760, scuffQ: 2.5, toeDelay: 0.052, toeVol: 0.22, wet: false },
      concrete: { heelFreq: 92, scuffFreq: 690, scuffQ: 1.85, toeDelay: 0.05, toeVol: 0.2, wet: false },
    };
    const p = profiles[surface] ?? profiles.concrete;

    const triggerHeel = (delay: number, gainScale: number, freqMult: number) => {
      const t0 = now + delay;
      const thud = this.ctx!.createOscillator();
      const thudGain = this.ctx!.createGain();
      thud.type = 'sine';
      const f0 = p.heelFreq * (heavyLanding ? 1.22 : sprinting ? 1.12 : 1.0) * lrPitch * freqMult;
      thud.frequency.setValueAtTime(f0, t0);
      thud.frequency.exponentialRampToValueAtTime(30, t0 + (heavyLanding ? 0.11 : 0.068));
      const thudVol = (heavyLanding ? 0.34 : sprinting ? 0.22 : 0.14) * gainScale;
      thudGain.gain.setValueAtTime(0.001, t0);
      thudGain.gain.linearRampToValueAtTime(thudVol, t0 + 0.005);
      thudGain.gain.exponentialRampToValueAtTime(0.001, t0 + (heavyLanding ? 0.13 : 0.075));
      thud.connect(thudGain);
      thudGain.connect(this.masterGain!);
      thud.start(t0);
      thud.stop(t0 + 0.15);

      const src = this.ctx!.createBufferSource();
      src.buffer = this.noiseBuffer!;
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = p.scuffFreq * (0.9 + Math.random() * 0.22) * lrPitch * freqMult;
      filter.Q.value = p.scuffQ;
      const nGain = this.ctx!.createGain();
      const vol = (heavyLanding ? 0.32 : sprinting ? 0.23 : 0.15) * gainScale;
      nGain.gain.setValueAtTime(0.001, t0);
      nGain.gain.linearRampToValueAtTime(vol, t0 + 0.004);
      nGain.gain.exponentialRampToValueAtTime(0.001, t0 + (p.wet ? 0.14 : 0.085));
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain!);
      src.start(t0, Math.random() * 0.7, p.wet ? 0.16 : 0.1);
    };

    // Stage 1: heel strike
    triggerHeel(0, 1.0, 1.0);
    // Stage 2: subtle toe roll-off for realistic human gait
    triggerHeel(heavyLanding ? 0.04 : p.toeDelay, p.toeVol * 3.1, 1.18);

    // Extra wet splash shimmer on Poolrooms water tiles
    if (p.wet) {
      const splash = this.ctx.createBufferSource();
      splash.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1850 + Math.random() * 450;
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(sprinting ? 0.14 : 0.08, now + 0.015);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      splash.connect(hp);
      hp.connect(sg);
      sg.connect(this.masterGain);
      splash.start(now + 0.015, Math.random() * 0.5, 0.21);
    }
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

  public playBreakerFlip(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Heavy metallic clunk + rising capacitor power-up chime
    const clunk = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    clunk.type = 'square';
    clunk.frequency.setValueAtTime(160, now);
    clunk.frequency.exponentialRampToValueAtTime(52, now + 0.08);
    cg.gain.setValueAtTime(0.22, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    clunk.connect(cg);
    cg.connect(this.masterGain);
    clunk.start(now);
    clunk.stop(now + 0.1);

    const surge = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    surge.type = 'sine';
    surge.frequency.setValueAtTime(220, now + 0.04);
    surge.frequency.exponentialRampToValueAtTime(660, now + 0.36);
    sg.gain.setValueAtTime(0.001, now + 0.04);
    sg.gain.linearRampToValueAtTime(0.16, now + 0.12);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    surge.connect(sg);
    sg.connect(this.masterGain);
    surge.start(now + 0.04);
    surge.stop(now + 0.45);
  }

  public playTapePickup(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.001, now + i * 0.055);
      gain.gain.linearRampToValueAtTime(0.16, now + i * 0.055 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.32);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.35);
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
