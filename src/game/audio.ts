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
  private pinkNoiseBuffer: AudioBuffer | null = null;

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

      // Smooth pink-filtered noise buffer (Paul Kellet approximation) for warm, non-harsh footsteps
      const pinkBuf = ctx.createBuffer(1, length, sampleRate);
      const pd = pinkBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = data[i];
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
      this.pinkNoiseBuffer = pinkBuf;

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
    if (!this.ctx) return;
    const buf = this.pinkNoiseBuffer ?? this.noiseBuffer;
    if (!buf) return;
    const now = this.ctx.currentTime;

    // Warm cushioned low thud with soft attack (no clicky transient)
    const thudOsc = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thudOsc.type = 'sine';
    const baseFreq = (68 + Math.random() * 10) * Math.max(0.75, Math.min(1.22, pitch));
    thudOsc.frequency.setValueAtTime(baseFreq, now);
    thudOsc.frequency.exponentialRampToValueAtTime(28, now + 0.16);
    const vol = Math.min(0.42, 0.14 + intensity * 0.25);
    thudGain.gain.setValueAtTime(0.0008, now);
    thudGain.gain.linearRampToValueAtTime(vol, now + 0.022);
    thudGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
    thudOsc.connect(thudGain);
    thudGain.connect(panner);
    thudOsc.start(now);
    thudOsc.stop(now + 0.2);

    // Soft rolling pink-noise stride brush
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 460 + Math.random() * 120;
    filter.Q.value = 0.7;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.0008, now);
    nGain.gain.linearRampToValueAtTime(vol * 0.42, now + 0.026);
    nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(panner);
    noise.start(now, Math.random() * 0.6, 0.18);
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
    if (!this.ctx || !this.masterGain) return;
    const buf = this.pinkNoiseBuffer ?? this.noiseBuffer;
    if (!buf) return;
    const now = this.ctx.currentTime;
    this.stepToggle = !this.stepToggle;
    const lrPitch = this.stepToggle ? 1.025 : 0.965;
    const panVal = this.stepToggle ? 0.12 : -0.12;

    // Gentle L/R stereo bus so steps feel grounded and natural without harshness
    let bus: AudioNode = this.masterGain;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const stereo = this.ctx.createStereoPanner();
      stereo.pan.value = heavyLanding ? 0 : panVal;
      stereo.connect(this.masterGain);
      bus = stereo;
    }

    // Warm acoustic profiles matched to floor surface
    const profiles: Record<
      FootstepSurface,
      { heelFreq: number; brushFreq: number; brushQ: number; toeDelay: number; toeScale: number; wet: boolean; dur: number }
    > = {
      carpet: { heelFreq: 64, brushFreq: 340, brushQ: 0.7, toeDelay: 0.072, toeScale: 0.52, wet: false, dur: 0.14 },
      water_tile: { heelFreq: 96, brushFreq: 920, brushQ: 1.05, toeDelay: 0.064, toeScale: 0.6, wet: true, dur: 0.18 },
      marble: { heelFreq: 118, brushFreq: 1120, brushQ: 1.45, toeDelay: 0.06, toeScale: 0.58, wet: false, dur: 0.125 },
      wood: { heelFreq: 102, brushFreq: 620, brushQ: 1.25, toeDelay: 0.068, toeScale: 0.56, wet: false, dur: 0.135 },
      concrete: { heelFreq: 86, brushFreq: 560, brushQ: 0.95, toeDelay: 0.065, toeScale: 0.54, wet: false, dur: 0.13 },
    };
    const p = profiles[surface] ?? profiles.concrete;

    const triggerSoftStrike = (delay: number, gainScale: number, freqMult: number) => {
      const t0 = now + delay;
      const attack = heavyLanding ? 0.016 : 0.022;
      const decay = heavyLanding ? p.dur * 1.35 : p.dur;

      // Soft warm cushion heel thud
      const thud = this.ctx!.createOscillator();
      const thudGain = this.ctx!.createGain();
      thud.type = 'sine';
      const f0 = p.heelFreq * (heavyLanding ? 1.15 : sprinting ? 1.08 : 1.0) * lrPitch * freqMult;
      thud.frequency.setValueAtTime(f0, t0);
      thud.frequency.exponentialRampToValueAtTime(30, t0 + decay);
      const thudVol = (heavyLanding ? 0.28 : sprinting ? 0.175 : 0.115) * gainScale;
      thudGain.gain.setValueAtTime(0.0008, t0);
      thudGain.gain.linearRampToValueAtTime(thudVol, t0 + attack);
      thudGain.gain.exponentialRampToValueAtTime(0.0008, t0 + decay + 0.02);
      thud.connect(thudGain);
      thudGain.connect(bus);
      thud.start(t0);
      thud.stop(t0 + decay + 0.04);

      // Silky pink-noise sole brush (low-Q bandpass rolled gently)
      const src = this.ctx!.createBufferSource();
      src.buffer = buf;
      const lp = this.ctx!.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = Math.min(2200, p.brushFreq * 2.1);
      const bp = this.ctx!.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = p.brushFreq * (0.94 + Math.random() * 0.12) * lrPitch * freqMult;
      bp.Q.value = p.brushQ;
      const nGain = this.ctx!.createGain();
      const brushVol = (heavyLanding ? 0.3 : sprinting ? 0.22 : 0.145) * gainScale;
      nGain.gain.setValueAtTime(0.0008, t0);
      nGain.gain.linearRampToValueAtTime(brushVol, t0 + attack + 0.004);
      nGain.gain.exponentialRampToValueAtTime(0.0008, t0 + decay + 0.015);
      src.connect(lp);
      lp.connect(bp);
      bp.connect(nGain);
      nGain.connect(bus);
      src.start(t0, Math.random() * 0.7, decay + 0.03);
    };

    // Smooth heel strike + gentle toe roll-off
    triggerSoftStrike(0, 1.0, 1.0);
    triggerSoftStrike(heavyLanding ? 0.048 : p.toeDelay, p.toeScale, 1.12);

    // Gentle shallow water ripple on Poolrooms tiles
    if (p.wet) {
      const ripple = this.ctx.createBufferSource();
      ripple.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1480 + Math.random() * 320;
      bp.Q.value = 1.4;
      const rg = this.ctx.createGain();
      rg.gain.setValueAtTime(0.0008, now + 0.02);
      rg.gain.linearRampToValueAtTime(sprinting ? 0.11 : 0.065, now + 0.055);
      rg.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
      ripple.connect(bp);
      bp.connect(rg);
      rg.connect(bus);
      ripple.start(now + 0.02, Math.random() * 0.5, 0.27);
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

  public playPuzzleTick(pitch = 1.0): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440 * pitch, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playPuzzleSolved(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [392.0, 523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.001, now + i * 0.06);
      gain.gain.linearRampToValueAtTime(0.17, now + i * 0.06 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.4);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.42);
    });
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

  // ---- TACTICAL SHOOTER AUDIO SUITE ----

  public playWeaponShot(weaponId: 'pistol' | 'shotgun' | 'smg'): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const randPitch = 0.94 + Math.random() * 0.12;

    if (weaponId === 'pistol') {
      // Crisp supersonic crack
      const crack = this.ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200 * randPitch, now);
      bp.frequency.exponentialRampToValueAtTime(620, now + 0.11);
      bp.Q.value = 0.9;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.001, now);
      cg.gain.linearRampToValueAtTime(0.42, now + 0.004);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      crack.connect(bp);
      bp.connect(cg);
      cg.connect(this.masterGain);
      crack.start(now, Math.random() * 0.4, 0.16);

      // Punchy body thump
      const thump = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(240 * randPitch, now);
      thump.frequency.exponentialRampToValueAtTime(52, now + 0.1);
      tg.gain.setValueAtTime(0.45, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      thump.connect(tg);
      tg.connect(this.masterGain);
      thump.start(now);
      thump.stop(now + 0.13);

      // Subtle room tail
      const tail = this.ctx.createBufferSource();
      tail.buffer = this.pinkNoiseBuffer ?? this.noiseBuffer;
      const tlp = this.ctx.createBiquadFilter();
      tlp.type = 'lowpass';
      tlp.frequency.value = 780;
      const tGain = this.ctx.createGain();
      tGain.gain.setValueAtTime(0.14, now + 0.015);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      tail.connect(tlp);
      tlp.connect(tGain);
      tGain.connect(this.masterGain);
      tail.start(now + 0.015, Math.random() * 0.3, 0.3);
    } else if (weaponId === 'shotgun') {
      // Thunderous chest-rattling boom + wide scatter blast
      const boom = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(165 * randPitch, now);
      boom.frequency.exponentialRampToValueAtTime(30, now + 0.26);
      bg.gain.setValueAtTime(0.72, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      boom.connect(bg);
      bg.connect(this.masterGain);
      boom.start(now);
      boom.stop(now + 0.32);

      const blast = this.ctx.createBufferSource();
      blast.buffer = this.noiseBuffer;
      const blp = this.ctx.createBiquadFilter();
      blp.type = 'lowpass';
      blp.frequency.setValueAtTime(3800 * randPitch, now);
      blp.frequency.exponentialRampToValueAtTime(420, now + 0.34);
      const blg = this.ctx.createGain();
      blg.gain.setValueAtTime(0.001, now);
      blg.gain.linearRampToValueAtTime(0.68, now + 0.005);
      blg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      blast.connect(blp);
      blp.connect(blg);
      blg.connect(this.masterGain);
      blast.start(now, Math.random() * 0.3, 0.4);

      // Iconic "KA-CHIK" pump-action shell rack 0.34s later
      const rack = (offset: number, freq: number, dur: number, vol: number) => {
        const t = now + offset;
        const src = this.ctx!.createBufferSource();
        src.buffer = this.noiseBuffer!;
        const bp = this.ctx!.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = freq;
        bp.Q.value = 3.2;
        const g = this.ctx!.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.masterGain!);
        src.start(t, Math.random() * 0.5, dur + 0.02);
      };
      rack(0.32, 1650, 0.075, 0.24);
      rack(0.45, 2400, 0.065, 0.26);
    } else {
      // SMG crisp staccato snap
      const snap = this.ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2650 * randPitch, now);
      bp.frequency.exponentialRampToValueAtTime(920, now + 0.07);
      bp.Q.value = 1.2;
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.001, now);
      sg.gain.linearRampToValueAtTime(0.34, now + 0.003);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      snap.connect(bp);
      bp.connect(sg);
      sg.connect(this.masterGain);
      snap.start(now, Math.random() * 0.5, 0.1);

      const punch = this.ctx.createOscillator();
      const pg = this.ctx.createGain();
      punch.type = 'triangle';
      punch.frequency.setValueAtTime(290 * randPitch, now);
      punch.frequency.exponentialRampToValueAtTime(75, now + 0.06);
      pg.gain.setValueAtTime(0.28, now);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      punch.connect(pg);
      pg.connect(this.masterGain);
      punch.start(now);
      punch.stop(now + 0.08);
    }
  }

  public playDryFire(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.025);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  public playReloadSound(durationSec = 1.2): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const click = (offset: number, freq: number, q: number, vol: number) => {
      const t = now + offset;
      const src = this.ctx!.createBufferSource();
      src.buffer = this.noiseBuffer!;
      const bp = this.ctx!.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq;
      bp.Q.value = q;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain!);
      src.start(t, Math.random() * 0.5, 0.08);
    };
    click(0.06, 950, 2.5, 0.22); // mag out
    click(durationSec * 0.52, 1450, 3.0, 0.26); // mag in
    click(durationSec * 0.84, 2400, 3.8, 0.28); // slide rack / bolt forward
  }

  public playWeaponSwap(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 2.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 0.5, 0.07);
  }

  public playBulletRicochet(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const start = 1900 + Math.random() * 900;
    osc.frequency.setValueAtTime(start, now);
    osc.frequency.exponentialRampToValueAtTime(start * 0.42, now + 0.09);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playHitMarker(isHeadshot = false): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const ping = (offset: number, freq: number, vol: number) => {
      const t = now + offset;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.045);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.06);
    };
    if (isHeadshot) {
      ping(0, 1780, 0.24);
      ping(0.032, 2480, 0.28);
    } else {
      ping(0, 1320, 0.19);
    }
  }

  public playEnemyKill(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Satisfying low crunch + bright metallic kill confirm chime
    const boom = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(140, now);
    boom.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    bg.gain.setValueAtTime(0.35, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    boom.connect(bg);
    bg.connect(this.masterGain);
    boom.start(now);
    boom.stop(now + 0.26);

    [880, 1318.5].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.055);
      g.gain.setValueAtTime(0.2, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.26);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.28);
    });
  }

  public playAmmoPickup(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [520, 740].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, now + i * 0.05);
      g.gain.setValueAtTime(0.08, now + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.09);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.1);
    });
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
