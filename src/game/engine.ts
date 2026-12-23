import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DIFFICULTY_CONFIGS,
  type CustomEnemy,
  type GameMode,
  type GameOverSnapshot,
  type GameScreenState,
  type GameSettings,
  type HudSnapshot,
  type MapId,
  type MultiplayerPlayerState,
  type RadarBlip,
  type VictorySnapshot,
} from '../types/game';
import { buildMapScene, type BuiltMapScene } from './mapBuilder';
import { getNextMapId, getSolidColliders, parseMapGrid, tileToWorld, type AABB2D, type MapGridDefinition } from './maps';
import { pickSpawnTileAwayFrom, resolveCircleCollisions } from './pathfinding';
import {
  PLAYER_CONSTANTS,
  computeDangerLevel,
  stepEnemyAI,
  stepPlayerKinematics,
  type EnemyAIState,
  type PlayerKinematics,
} from './rules';
import { createMapMaterials, type MapMaterialSet } from './textures';
import { HorrorAudioEngine } from './audio';
import {
  getBestEscapeTime,
  getBestSurvivalTime,
  setBestEscapeTime,
  setBestSurvivalTime,
} from '../utils/enemyStorage';

interface LiveEnemyVisual {
  ai: EnemyAIState;
  data: CustomEnemy;
  group: THREE.Group;
  faceMesh: THREE.Mesh;
  auraMesh: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  texture: THREE.Texture;
}

interface RemotePlayerVisual {
  group: THREE.Group;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  labelMat?: THREE.SpriteMaterial;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (snapshot: GameOverSnapshot) => void;
  onVictory: (snapshot: VictorySnapshot) => void;
  onPointerLockChange: (locked: boolean) => void;
  onLocalMoveBroadcast?: (x: number, y: number, z: number, yaw: number, alive: boolean) => void;
  onLocalCaughtBroadcast?: (killerName: string) => void;
}

const _tmpVec = new THREE.Vector3();
const _billboardQuat = new THREE.Quaternion();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class FriendsHorrorEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private audio = new HorrorAudioEngine();
  private isSoftwareGl: boolean;

  private mapId: MapId = 'backrooms';
  private grid: MapGridDefinition;
  private colliders: AABB2D[] = [];
  private mapMats: MapMaterialSet | null = null;
  private builtMap: BuiltMapScene | null = null;

  private hemiLight: THREE.HemisphereLight;
  private keyDirLight: THREE.DirectionalLight;
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;

  private screenState: GameScreenState = 'title';
  private mode: GameMode = 'escape';
  private settings: GameSettings;
  private enemyRoster: CustomEnemy[] = [];
  private liveEnemies: LiveEnemyVisual[] = [];
  private remotePlayers = new Map<string, RemotePlayerVisual>();

  private player: PlayerKinematics = {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    grounded: true,
    stamina: 1,
    exhausted: false,
    coyoteTimer: 0.12,
    jumpBufferTimer: 0,
  };

  private keysHeld = new Set<string>();
  private jumpQueued = false;
  private isPointerLocked = false;
  private isDraggingLook = false;
  private lastDragX = 0;
  private lastDragY = 0;

  private elapsedTotal = 0;
  private survivedSeconds = 0;
  private closeCalls = 0;
  private spawnTimer = 0;
  private stepDistAccum = 0;
  private headBobPhase = 0;
  private cameraTrauma = 0;
  private jumpscareTimer = 0;
  private pendingCatch: { enemy: LiveEnemyVisual } | null = null;
  private hudEmitAccum = 0;
  private mpEmitAccum = 0;

  private keysCollected = 0;
  private keysRequired = 0;
  private breakersFlipped = 0;
  private breakersRequired = 0;
  private tapeCollected = false;
  private doorUnlocked = false;
  private pickupToast = '';
  private pickupToastTimer = 0;

  private rafId = 0;
  private lastFrameTime = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;
  private textureLoader = new THREE.TextureLoader();
  private auraCanvasTex: THREE.CanvasTexture;
  private enemyPlaneGeo = new THREE.PlaneGeometry(2.35, 2.35);
  private auraPlaneGeo = new THREE.PlaneGeometry(3.25, 3.25);
  private shadowDiscGeo = new THREE.CircleGeometry(1.18, 24);

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    initialMap: MapId,
    initialRoster: CustomEnemy[],
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.mapId = initialMap;
    this.enemyRoster = [...initialRoster];
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      this.settings.fov,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      190,
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.applyRendererQuality();
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));

    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Mandatory studio environment map for PBR reflections on lockers, gurneys, rails & wet tiles
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Base atmospheric lights (updated per map theme)
    this.hemiLight = new THREE.HemisphereLight(0x7b989e, 0x1e1d18, 0.85);
    this.scene.add(this.hemiLight);

    this.keyDirLight = new THREE.DirectionalLight(0xd9e8d2, 0.45);
    this.keyDirLight.position.set(14, 24, 12);
    this.scene.add(this.keyDirLight);

    // Player flashlight cone
    this.flashlight = new THREE.SpotLight(0xfff1d6, 58, 48, Math.PI / 5.2, 0.55, 1.25);
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Soft radial aura texture behind floating meme faces
    const auraC = document.createElement('canvas');
    auraC.width = 128;
    auraC.height = 128;
    const actx = auraC.getContext('2d')!;
    const agrad = actx.createRadialGradient(64, 64, 10, 64, 64, 62);
    agrad.addColorStop(0, 'rgba(255,255,255,0.42)');
    agrad.addColorStop(0.55, 'rgba(255,255,255,0.12)');
    agrad.addColorStop(1, 'rgba(255,255,255,0)');
    actx.fillStyle = agrad;
    actx.fillRect(0, 0, 128, 128);
    this.auraCanvasTex = new THREE.CanvasTexture(auraC);
    this.auraCanvasTex.colorSpace = THREE.SRGBColorSpace;

    this.grid = parseMapGrid(this.mapId);
    this.rebuildWorld(this.mapId);
    this.spawnTitleShowcaseEnemies();
    this.resetPlayerToSpawn();

    this.audio.setVolume(this.settings.masterVolume, this.settings.muted);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.bindEvents();

    this.lastFrameTime = performance.now();
    this.startLoop();
  }

  private applyRendererQuality(): void {
    const q = this.settings.graphicsQuality;
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.renderer.shadowMap.autoUpdate = false;
      return;
    }
    const maxDpr = window.devicePixelRatio || 1;
    const targetDpr = q === 'low' ? 0.85 : q === 'high' ? Math.min(maxDpr, 2) : Math.min(maxDpr, 1.35);
    this.renderer.setPixelRatio(targetDpr);
    const shadowsOn = q !== 'low';
    this.renderer.shadowMap.enabled = shadowsOn;
    this.renderer.shadowMap.autoUpdate = q === 'high';
    if (shadowsOn) this.renderer.shadowMap.needsUpdate = true;
  }

  private preloadAllEnemyClips(): void {
    const allClips = this.enemyRoster.flatMap((e) => e.soundClips ?? []);
    if (allClips.length > 0) {
      void this.audio.preloadClips(allClips);
    }
  }

  private resetObjectives(): void {
    this.keysCollected = 0;
    this.breakersFlipped = 0;
    this.tapeCollected = false;
    this.doorUnlocked = false;
    this.pickupToast = '';
    this.pickupToastTimer = 0;
    if (!this.builtMap) {
      this.keysRequired = 0;
      this.breakersRequired = 0;
      return;
    }
    this.keysRequired = this.builtMap.keyPickups.length;
    for (const kp of this.builtMap.keyPickups) {
      kp.collected = false;
      kp.group.visible = true;
    }
    this.breakersRequired = this.builtMap.breakerSwitches.length;
    for (const bs of this.builtMap.breakerSwitches) {
      bs.flipped = false;
      bs.leverMesh.rotation.x = 0.55;
      bs.lampMat.color.setHex(0xff7043);
      bs.lampMat.emissive.setHex(0xff5722);
      bs.beamMat.color.setHex(0xff7043);
    }
    if (this.builtMap.bonusTape) {
      this.builtMap.bonusTape.collected = false;
      this.builtMap.bonusTape.group.visible = true;
    }
    const door = this.builtMap.escapeDoor;
    door.unlocked = false;
    door.panelMat.color.setHex(0x3b1518);
    door.panelMat.emissive.setHex(0x8f1a22);
    door.panelMat.emissiveIntensity = 0.75;
    door.signMat.color.setHex(0xff3b3b);
    door.signMat.emissive.setHex(0xd92632);
    door.signMat.emissiveIntensity = 2.2;
    if (door.light) {
      door.light.color.setHex(0xd92632);
      door.light.intensity = 18;
    }
  }

  private unlockEscapeDoor(): void {
    this.doorUnlocked = true;
    this.audio.playDoorUnlock();
    this.pickupToast = 'Escape Door Unlocked!';
    this.pickupToastTimer = 4.2;
    if (!this.builtMap) return;
    const door = this.builtMap.escapeDoor;
    door.unlocked = true;
    door.panelMat.color.setHex(0x133d28);
    door.panelMat.emissive.setHex(0x26d975);
    door.panelMat.emissiveIntensity = 1.45;
    door.signMat.color.setHex(0x69ffad);
    door.signMat.emissive.setHex(0x26d975);
    door.signMat.emissiveIntensity = 2.8;
    if (door.light) {
      door.light.color.setHex(0x26d975);
      door.light.intensity = 28;
    }
  }

  public updateSettings(next: GameSettings): void {
    const qualityChanged = next.graphicsQuality !== this.settings.graphicsQuality;
    this.settings = { ...next };
    this.camera.fov = this.settings.fov;
    this.camera.updateProjectionMatrix();
    this.audio.setVolume(this.settings.masterVolume, this.settings.muted);
    if (qualityChanged) {
      this.applyRendererQuality();
      const prevState = this.screenState;
      this.rebuildWorld(this.mapId);
      if (prevState === 'title') {
        this.spawnTitleShowcaseEnemies();
      } else if (prevState === 'playing' || prevState === 'paused') {
        this.resetObjectives();
        this.spawnInitialRunEnemies();
      }
    }
  }

  public updateRoster(roster: CustomEnemy[]): void {
    this.enemyRoster = [...roster];
    this.preloadAllEnemyClips();
    if (this.screenState === 'title') {
      this.spawnTitleShowcaseEnemies();
    }
  }

  public setMap(mapId: MapId): void {
    if (this.mapId === mapId && this.builtMap) return;
    this.mapId = mapId;
    this.rebuildWorld(mapId);
    this.resetPlayerToSpawn();
    if (this.screenState === 'title') {
      this.spawnTitleShowcaseEnemies();
    }
  }

  public startRun(mode: GameMode, mapId: MapId): void {
    this.audio.unlock();
    this.mode = mode;
    if (this.mapId !== mapId) {
      this.setMap(mapId);
    }
    this.keysHeld.clear();
    this.jumpQueued = false;
    this.pendingCatch = null;
    this.jumpscareTimer = 0;
    this.cameraTrauma = 0;
    this.survivedSeconds = 0;
    this.closeCalls = 0;
    this.stepDistAccum = 0;
    this.headBobPhase = 0;
    this.resetObjectives();
    this.resetPlayerToSpawn();
    this.preloadAllEnemyClips();
    this.spawnInitialRunEnemies();

    const diff = DIFFICULTY_CONFIGS[this.settings.difficulty];
    this.spawnTimer = diff.spawnIntervalSec;
    this.screenState = 'playing';
    this.audio.setPaused(false);
    document.body.dataset.state = 'playing';
    this.emitHudNow();
  }

  public setPaused(paused: boolean): void {
    if (this.screenState !== 'playing' && this.screenState !== 'paused') return;
    this.screenState = paused ? 'paused' : 'playing';
    document.body.dataset.state = this.screenState;
    this.audio.setPaused(paused);
    if (paused) {
      this.keysHeld.clear();
      this.exitPointerLock();
    } else {
      this.audio.unlock();
      this.lastFrameTime = performance.now();
    }
  }

  public returnToTitle(): void {
    this.screenState = 'title';
    document.body.dataset.state = 'title';
    this.pendingCatch = null;
    this.jumpscareTimer = 0;
    this.keysHeld.clear();
    this.exitPointerLock();
    this.audio.clearEnemySounds();
    this.audio.setPaused(true);
    this.spawnTitleShowcaseEnemies();
    this.resetPlayerToSpawn();
  }

  public requestPointerLock(): void {
    if (this.screenState !== 'playing') return;
    this.audio.unlock();
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Ignore if sandbox blocks pointer lock; drag fallback remains active
    }
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // ignore
    }
  }

  public syncRemotePlayers(players: MultiplayerPlayerState[], localId: string | null): void {
    const activeIds = new Set<string>();
    for (const p of players) {
      if (p.id === localId) continue;
      activeIds.add(p.id);
      let vis = this.remotePlayers.get(p.id);
      if (!vis) {
        const g = new THREE.Group();
        const app = p.appearance;
        const suitHex = app?.suitColor || p.color || '#6aa3d5';
        const visorHex = app?.visorColor || '#ffeec2';
        const style = app?.style || 'survivor';
        const accessory = app?.accessory || 'backpack';

        const bodyMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(suitHex),
          roughness: style === 'hazmat' ? 0.35 : 0.62,
          metalness: style === 'hazmat' ? 0.25 : 0.12,
        });
        const bodyRadius = style === 'hazmat' ? 0.36 : style === 'scout' ? 0.28 : 0.32;
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(bodyRadius, 0.88, 6, 12), bodyMat);
        body.position.y = 0.82;
        g.add(body);

        const headMat = new THREE.MeshStandardMaterial({
          color: style === 'hazmat' ? new THREE.Color(suitHex) : 0xe6ddd0,
          roughness: style === 'hazmat' ? 0.38 : 0.7,
        });
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), headMat);
        head.position.y = 1.56;
        g.add(head);

        if (style === 'hoodie') {
          const hood = new THREE.Mesh(
            new THREE.TorusGeometry(0.24, 0.08, 8, 16),
            bodyMat,
          );
          hood.rotation.x = Math.PI / 2;
          hood.position.set(0, 1.44, 0.05);
          g.add(hood);
        }

        // Glowing visor/headlamp dot in player's chosen visor color
        const visor = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, style === 'hazmat' ? 0.14 : 0.09, 0.14),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(visorHex) }),
        );
        visor.position.set(0, 1.58, -0.2);
        g.add(visor);

        // Chosen accessory
        if (accessory === 'backpack') {
          const pack = new THREE.Mesh(
            new THREE.BoxGeometry(0.38, 0.46, 0.22),
            new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.7 }),
          );
          pack.position.set(0, 0.92, 0.34);
          g.add(pack);
        } else if (accessory === 'headset') {
          const band = new THREE.Mesh(
            new THREE.TorusGeometry(0.25, 0.03, 6, 16, Math.PI),
            new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.4, metalness: 0.7 }),
          );
          band.position.set(0, 1.58, 0);
          g.add(band);
          for (const side of [-0.25, 0.25]) {
            const cup = new THREE.Mesh(
              new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10),
              new THREE.MeshStandardMaterial({ color: new THREE.Color(visorHex), roughness: 0.3 }),
            );
            cup.rotation.z = Math.PI / 2;
            cup.position.set(side, 1.56, 0);
            g.add(cup);
          }
        } else if (accessory === 'halo') {
          const halo = new THREE.Mesh(
            new THREE.TorusGeometry(0.28, 0.025, 8, 24),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(visorHex) }),
          );
          halo.rotation.x = Math.PI / 2;
          halo.position.set(0, 1.98, 0);
          g.add(halo);
        }

        this.scene.add(g);
        vis = { group: g, targetX: p.x, targetY: p.y, targetZ: p.z, targetYaw: p.yaw };
        g.position.set(p.x, p.y, p.z);
        this.remotePlayers.set(p.id, vis);
      }
      vis.targetX = p.x;
      vis.targetY = p.y;
      vis.targetZ = p.z;
      vis.targetYaw = p.yaw;
      vis.group.visible = p.alive;
    }

    for (const [id, vis] of Array.from(this.remotePlayers.entries())) {
      if (!activeIds.has(id)) {
        this.scene.remove(vis.group);
        this.remotePlayers.delete(id);
      }
    }
  }

  private rebuildWorld(mapId: MapId): void {
    this.clearLiveEnemies();
    if (this.builtMap) {
      this.scene.remove(this.builtMap.group);
      this.builtMap.dispose();
      this.builtMap = null;
    }
    if (this.mapMats) {
      for (const d of this.mapMats.disposables) d.dispose();
      this.mapMats = null;
    }

    this.grid = parseMapGrid(mapId);
    this.colliders = getSolidColliders(this.grid);

    this.scene.background = new THREE.Color(this.grid.meta.fogHex);
    this.scene.fog = new THREE.FogExp2(this.grid.meta.fogHex, this.grid.meta.fogDensity);

    this.hemiLight.color.setHex(this.grid.meta.hemiSkyHex);
    this.hemiLight.groundColor.setHex(this.grid.meta.hemiGroundHex);
    this.hemiLight.intensity = this.grid.meta.hemiIntensity;

    this.keyDirLight.color.setHex(this.grid.meta.keyLightHex);
    this.keyDirLight.intensity = this.grid.meta.keyLightIntensity * 0.42;

    this.flashlight.color.setHex(this.grid.meta.flashlightColor);
    this.flashlight.intensity = this.grid.meta.flashlightIntensity;

    this.mapMats = createMapMaterials(mapId, this.renderer);
    this.builtMap = buildMapScene(this.grid, this.mapMats, this.isSoftwareGl, this.settings.graphicsQuality);
    this.scene.add(this.builtMap.group);
    this.resetObjectives();
  }

  private resetPlayerToSpawn(): void {
    const sp = tileToWorld(this.grid, this.grid.spawnTile.col, this.grid.spawnTile.row);
    this.player = {
      x: sp.x,
      y: 0,
      z: sp.z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: this.grid.spawnTile.yaw,
      pitch: 0,
      grounded: true,
      stamina: 1,
      exhausted: false,
      coyoteTimer: PLAYER_CONSTANTS.coyoteTime,
      jumpBufferTimer: 0,
    };
  }

  private clearLiveEnemies(): void {
    for (const e of this.liveEnemies) {
      this.scene.remove(e.group);
      this.audio.removeEnemySound(e.ai.id);
      (e.faceMesh.material as THREE.Material).dispose();
      (e.auraMesh.material as THREE.Material).dispose();
      e.texture.dispose();
    }
    this.liveEnemies = [];
  }

  private getSelectableEnemies(): CustomEnemy[] {
    if (this.mode === 'custom') {
      const enabled = this.enemyRoster.filter((e) => e.enabled);
      if (enabled.length > 0) return enabled;
    }
    return this.enemyRoster;
  }

  private createEnemyVisual(data: CustomEnemy, x: number, z: number, uniqueId: string): LiveEnemyVisual {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const tex = this.textureLoader.load(data.imageDataUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());

    // Uploaded image applied directly to the enemy billboard face (supports PNG transparency!)
    const faceMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
      fog: true,
    });
    const faceMesh = new THREE.Mesh(this.enemyPlaneGeo, faceMat);
    faceMesh.position.y = 1.72;
    faceMesh.renderOrder = 2;
    group.add(faceMesh);

    // Subtle dread glow halo behind face matching enemy's accent color
    const auraMat = new THREE.MeshBasicMaterial({
      map: this.auraCanvasTex,
      color: new THREE.Color(data.accentColor || '#d92632'),
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const auraMesh = new THREE.Mesh(this.auraPlaneGeo, auraMat);
    auraMesh.position.set(0, 1.72, -0.08);
    auraMesh.renderOrder = 1;
    group.add(auraMesh);

    // Soft radial contact shadow grounded at y = 0.02
    const shadowMesh = new THREE.Mesh(
      this.shadowDiscGeo,
      this.mapMats?.contactShadow ??
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }),
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.025;
    group.add(shadowMesh);

    this.scene.add(group);

    const ai: EnemyAIState = {
      id: uniqueId,
      name: data.name,
      archetype: data.archetype,
      speedMultiplier: data.speedMultiplier,
      x,
      z,
      vx: 0,
      vz: 0,
      mode: 'patrol',
      seesPlayer: false,
      path: [],
      repathTimer: 0,
      alertBoost: 0.35,
      stuckTimer: 0,
      lastDistToPlayer: 20,
      bobPhase: Math.random() * Math.PI * 2,
      windupTimer: 0,
      closeCallCooldown: 0,
      spotCooldown: 0,
    };

    return { ai, data, group, faceMesh, auraMesh, shadowMesh, texture: tex };
  }

  private spawnTitleShowcaseEnemies(): void {
    this.clearLiveEnemies();
    if (this.enemyRoster.length === 0) return;
    const sp = tileToWorld(this.grid, this.grid.spawnTile.col, this.grid.spawnTile.row);
    const yaw = this.grid.spawnTile.yaw;
    const forwardX = -Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const showcase = this.enemyRoster[0];

    // Pick a dramatic unobstructed position down the corridor, nudging sideways if a pillar occupies the center
    const candidates = [
      { dist: 9.5, side: 0 },
      { dist: 7.5, side: 2.8 },
      { dist: 7.5, side: -2.8 },
      { dist: 12.0, side: 2.6 },
    ];
    let chosenX = sp.x + forwardX * 8;
    let chosenZ = sp.z + forwardZ * 8;
    for (const c of candidates) {
      const tx = sp.x + forwardX * c.dist + rightX * c.side;
      const tz = sp.z + forwardZ * c.dist + rightZ * c.side;
      const check = resolveCircleCollisions(tx, tz, 0.9, this.colliders);
      if (Math.hypot(check.x - tx, check.z - tz) < 0.15) {
        chosenX = tx;
        chosenZ = tz;
        break;
      }
    }
    this.liveEnemies.push(this.createEnemyVisual(showcase, chosenX, chosenZ, 'title-showcase-0'));
  }

  private spawnInitialRunEnemies(): void {
    this.clearLiveEnemies();
    const pool = this.getSelectableEnemies();
    if (pool.length === 0) return;
    const diff = DIFFICULTY_CONFIGS[this.settings.difficulty];
    const targetCount =
      this.mode === 'custom'
        ? Math.min(pool.length, 6)
        : Math.min(diff.initialEnemies, diff.maxEnemies);

    for (let i = 0; i < targetCount; i++) {
      const def = pool[i % pool.length];
      const spawn = this.grid.enemySpawns[i % this.grid.enemySpawns.length];
      const world = tileToWorld(this.grid, spawn.col, spawn.row);
      this.liveEnemies.push(
        this.createEnemyVisual(def, world.x, world.z, `${def.id}-${Date.now()}-${i}`),
      );
    }
  }

  private spawnAdditionalEnemy(): void {
    const pool = this.getSelectableEnemies();
    if (pool.length === 0) return;
    const def = pool[this.liveEnemies.length % pool.length];
    const spot = pickSpawnTileAwayFrom(this.grid, this.player.x, this.player.z, 18);
    this.liveEnemies.push(
      this.createEnemyVisual(def, spot.x, spot.z, `${def.id}-${Date.now()}-${this.liveEnemies.length}`),
    );
  }

  private bindEvents(): void {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (this.screenState === 'playing') e.preventDefault();
      }
      if (this.screenState === 'playing' && (e.code === 'Space' || e.key === ' ')) {
        if (!e.repeat) this.jumpQueued = true;
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.screenState === 'playing') {
          this.setPaused(true);
        } else if (this.screenState === 'paused') {
          this.setPaused(false);
        }
      }
      if (e.code === 'KeyM' && !e.repeat) {
        const nextMuted = !this.settings.muted;
        this.settings.muted = nextMuted;
        this.audio.setVolume(this.settings.masterVolume, nextMuted);
      }
      this.keysHeld.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keysHeld.delete(e.code);
    };

    const onBlurOrHidden = () => {
      this.keysHeld.clear();
      this.isDraggingLook = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (this.screenState !== 'playing') return;
      const sens = 0.0022 * this.settings.mouseSensitivity;
      const ySign = this.settings.invertY ? -1 : 1;

      if (this.isPointerLocked) {
        this.player.yaw -= e.movementX * sens;
        this.player.pitch = Math.max(-1.25, Math.min(1.25, this.player.pitch - e.movementY * sens * ySign));
      } else if (this.isDraggingLook) {
        const dx = e.clientX - this.lastDragX;
        const dy = e.clientY - this.lastDragY;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.player.yaw -= dx * sens * 1.4;
        this.player.pitch = Math.max(-1.25, Math.min(1.25, this.player.pitch - dy * sens * 1.4 * ySign));
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (this.screenState !== 'playing') return;
      if (e.target !== this.renderer.domElement) return;
      this.isDraggingLook = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.audio.unlock();
      this.preloadAllEnemyClips();
      if (!this.isPointerLocked) {
        this.requestPointerLock();
      }
    };

    const onMouseUp = () => {
      this.isDraggingLook = false;
    };

    const onPointerLockChange = () => {
      this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
      this.callbacks.onPointerLockChange(this.isPointerLocked);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.cancelLoop();
    };
    const onContextRestored = () => {
      this.lastFrameTime = performance.now();
      this.startLoop();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlurOrHidden);
    document.addEventListener('visibilitychange', onBlurOrHidden);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    this.renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    this.unbindEvents = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlurOrHidden);
      document.removeEventListener('visibilitychange', onBlurOrHidden);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      this.renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
    };
  }

  private unbindEvents: () => void = () => {};

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.rafId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.rafId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.rafId = window.setTimeout(cb, 80);
      }
    };
    this.rafId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.update(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    if (this.isSoftwareGl) {
      this.rafId = window.setTimeout(tick, 16);
    } else {
      this.rafId = requestAnimationFrame(tick);
    }
  }

  private cancelLoop(): void {
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.rafId);
  }

  private update(dt: number): void {
    this.elapsedTotal += dt;

    // Flicker fluorescent ceiling lights on every screen state for eerie atmosphere
    if (this.builtMap) {
      for (let i = 0; i < this.builtMap.flickerLights.length; i++) {
        const fl = this.builtMap.flickerLights[i];
        const wave = Math.sin(this.elapsedTotal * fl.speed + fl.phase);
        const drop = wave > 0.94 || Math.sin(this.elapsedTotal * 23 + fl.phase * 3) > 0.97 ? 0.25 : 1.0;
        const intensity = fl.baseIntensity * (0.9 + 0.1 * wave) * drop;
        if (fl.light) fl.light.intensity = intensity;
        fl.tubeMat.emissiveIntensity = fl.baseEmissive * (0.85 + 0.15 * wave) * drop;
      }
      // Subtle ambient dust drift
      this.builtMap.dustPoints.position.y = Math.sin(this.elapsedTotal * 0.25) * 0.18;

      // Animate glowing collectible keys / fuses
      for (let i = 0; i < this.builtMap.keyPickups.length; i++) {
        const kp = this.builtMap.keyPickups[i];
        if (kp.collected) continue;
        kp.orbMesh.rotation.y = this.elapsedTotal * 1.9 + i;
        kp.orbMesh.position.y = 1.25 + Math.sin(this.elapsedTotal * 2.8 + i * 1.2) * 0.14;
      }

      // Animate floating bonus VHS signal tape
      if (this.builtMap.bonusTape && !this.builtMap.bonusTape.collected) {
        this.builtMap.bonusTape.tapeMesh.rotation.y = this.elapsedTotal * 2.2;
        this.builtMap.bonusTape.tapeMesh.position.y = 1.25 + Math.sin(this.elapsedTotal * 3.1) * 0.16;
      }
    }

    // Interpolate any connected multiplayer player avatars smoothly
    for (const rp of this.remotePlayers.values()) {
      const k = 1 - Math.exp(-12 * dt);
      rp.group.position.x += (rp.targetX - rp.group.position.x) * k;
      rp.group.position.y += (rp.targetY - rp.group.position.y) * k;
      rp.group.position.z += (rp.targetZ - rp.group.position.z) * k;
      rp.group.rotation.y = rp.targetYaw;
    }

    if (this.screenState === 'title') {
      this.updateTitleTour();
      return;
    }

    if (this.screenState === 'paused' || this.screenState === 'gameover' || this.screenState === 'victory') {
      return;
    }

    // Jumpscare final impact beat before revealing Game Over modal
    if (this.pendingCatch) {
      this.jumpscareTimer -= dt;
      this.cameraTrauma = 1.0;
      const e = this.pendingCatch.enemy;
      this.camera.lookAt(e.group.position.x, 1.65, e.group.position.z);
      this.camera.position.x += (Math.random() - 0.5) * 0.18;
      this.camera.position.y += (Math.random() - 0.5) * 0.16;
      if (this.jumpscareTimer <= 0) {
        const killer = this.pendingCatch.enemy;
        this.pendingCatch = null;
        this.finalizeGameOver(killer);
      }
      return;
    }

    this.survivedSeconds += dt;

    // Gather movement input
    const forward =
      (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0) -
      (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0);
    const right =
      (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0) -
      (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0);
    const sprint = this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight');
    const jumpHeld = this.keysHeld.has('Space');
    const jumpJustPressed = this.jumpQueued;
    this.jumpQueued = false;

    const kin = stepPlayerKinematics(
      this.player,
      { forward, right, sprint, jumpJustPressed, jumpHeld },
      dt,
    );

    if (kin.jumped) this.audio.playJump();
    if (kin.landed) {
      this.audio.playFootstep(false, true, this.grid.meta.surface);
      this.cameraTrauma = Math.max(this.cameraTrauma, 0.12);
    }

    // Resolve smooth sliding wall collisions
    const resolved = resolveCircleCollisions(
      kin.steppedX,
      kin.steppedZ,
      PLAYER_CONSTANTS.radius,
      this.colliders,
    );
    const movedDist = Math.hypot(resolved.x - this.player.x, resolved.z - this.player.z);
    this.player.x = resolved.x;
    this.player.z = resolved.z;

    // Footsteps & head-bob synced strictly to distance traveled + map floor material
    if (this.player.grounded && movedDist > 0.002) {
      this.stepDistAccum += movedDist;
      this.headBobPhase += movedDist * (kin.isSprinting ? 2.4 : 1.9);
      const stepStride = kin.isSprinting ? 2.15 : 1.85;
      if (this.stepDistAccum >= stepStride) {
        this.stepDistAccum -= stepStride;
        this.audio.playFootstep(kin.isSprinting, false, this.grid.meta.surface);
      }
    }

    // Dynamic FOV widening while sprinting
    const targetFov = this.settings.fov + (kin.isSprinting ? 8 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-8 * dt));
      this.camera.updateProjectionMatrix();
    }

    // Position first-person camera + subtle head-bob + decaying trauma shake
    const bobOffset =
      this.settings.headBob && this.player.grounded
        ? Math.sin(this.headBobPhase) * (kin.isSprinting ? 0.085 : 0.05)
        : 0;
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
    const shake = this.cameraTrauma * this.cameraTrauma;
    const sx = (Math.random() - 0.5) * 0.25 * shake;
    const sy = (Math.random() - 0.5) * 0.2 * shake;

    this.camera.position.set(this.player.x + sx, this.player.y + PLAYER_CONSTANTS.eyeHeight + bobOffset + sy, this.player.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.player.yaw + (Math.random() - 0.5) * 0.04 * shake;
    this.camera.rotation.x = this.player.pitch + (Math.random() - 0.5) * 0.03 * shake;
    this.camera.rotation.z = right * -0.02 + (Math.random() - 0.5) * 0.04 * shake;

    // Update flashlight slightly anchored to camera with crisp forward projection
    this.camera.getWorldDirection(_tmpVec);
    this.flashlight.position.copy(this.camera.position);
    this.flashlightTarget.position.copy(this.camera.position).addScaledVector(_tmpVec, 10);

    // Update 3D audio listener
    this.audio.updateListener(this.player.x, this.player.y + PLAYER_CONSTANTS.eyeHeight, this.player.z, this.player.yaw);

    if (this.pickupToastTimer > 0) {
      this.pickupToastTimer -= dt;
      if (this.pickupToastTimer <= 0) {
        this.pickupToast = '';
      }
    }

    // Multi-objective progression: Keys (K) + Power Breakers (S) + Bonus Signal Tape (T) -> Escape Door (D)
    if (this.builtMap && (this.mode === 'escape' || this.mode === 'multiplayer')) {
      for (let i = 0; i < this.builtMap.keyPickups.length; i++) {
        const kp = this.builtMap.keyPickups[i];
        if (kp.collected) continue;
        const dist = Math.hypot(kp.x - this.player.x, kp.z - this.player.z);
        if (dist < 2.0) {
          kp.collected = true;
          kp.group.visible = false;
          this.keysCollected += 1;
          this.audio.playKeyPickup();
          if (
            this.keysCollected >= this.keysRequired &&
            this.breakersFlipped >= this.breakersRequired &&
            !this.doorUnlocked
          ) {
            this.unlockEscapeDoor();
          } else {
            this.pickupToast = `Collected ${this.grid.meta.keyItemName} (${this.keysCollected}/${this.keysRequired})`;
            this.pickupToastTimer = 2.8;
          }
        }
      }

      for (let i = 0; i < this.builtMap.breakerSwitches.length; i++) {
        const bs = this.builtMap.breakerSwitches[i];
        if (bs.flipped) continue;
        const dist = Math.hypot(bs.x - this.player.x, bs.z - this.player.z);
        if (dist < 2.2) {
          bs.flipped = true;
          bs.leverMesh.rotation.x = -0.55;
          bs.lampMat.color.setHex(0x00e5ff);
          bs.lampMat.emissive.setHex(0x00bcd4);
          bs.beamMat.color.setHex(0x00e5ff);
          this.breakersFlipped += 1;
          this.audio.playBreakerFlip();
          if (
            this.keysCollected >= this.keysRequired &&
            this.breakersFlipped >= this.breakersRequired &&
            !this.doorUnlocked
          ) {
            this.unlockEscapeDoor();
          } else {
            this.pickupToast = `Breaker Powered (${this.breakersFlipped}/${this.breakersRequired})`;
            this.pickupToastTimer = 2.8;
          }
        }
      }

      if (this.builtMap.bonusTape && !this.builtMap.bonusTape.collected) {
        const tDist = Math.hypot(
          this.builtMap.bonusTape.x - this.player.x,
          this.builtMap.bonusTape.z - this.player.z,
        );
        if (tDist < 2.0) {
          this.builtMap.bonusTape.collected = true;
          this.builtMap.bonusTape.group.visible = false;
          this.tapeCollected = true;
          this.audio.playTapePickup();
          this.pickupToast = 'Bonus Signal Tape Recovered!';
          this.pickupToastTimer = 3.2;
        }
      }

      if (this.doorUnlocked) {
        const dDist = Math.hypot(
          this.builtMap.escapeDoor.x - this.player.x,
          this.builtMap.escapeDoor.z - this.player.z,
        );
        if (dDist < 2.35) {
          this.finalizeVictory();
          return;
        }
      }
    }

    // Endless Chase, Survival & Escape timed spawns
    const diff = DIFFICULTY_CONFIGS[this.settings.difficulty];
    if (this.mode === 'endless' || this.mode === 'survival' || this.mode === 'escape') {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const cap = this.mode === 'endless' ? diff.maxEnemies + 2 : diff.maxEnemies;
        if (this.liveEnemies.length < cap) {
          this.spawnAdditionalEnemy();
        }
        this.spawnTimer = diff.spawnIntervalSec;
      }
    }

    // Update every enemy AI entity & billboard visual
    let nearestDist = Infinity;
    let nearestName = '';
    for (let i = 0; i < this.liveEnemies.length; i++) {
      const e = this.liveEnemies[i];
      const stepRes = stepEnemyAI(
        e.ai,
        this.player.x,
        this.player.z,
        this.player.vx,
        this.player.vz,
        this.player.yaw,
        this.grid,
        diff,
        this.survivedSeconds,
        dt,
      );

      // Push enemy away from walls cleanly matching face visual core
      const er = resolveCircleCollisions(e.ai.x, e.ai.z, 0.62, this.colliders);
      e.ai.x = er.x;
      e.ai.z = er.z;

      if (stepRes.triggeredSpotTelegraph) {
        this.audio.playEnemySpotSound(
          e.ai.id,
          e.ai.x,
          1.6,
          e.ai.z,
          e.data.soundClips,
          e.data.soundPitch,
        );
      }
      if (stepRes.triggeredCloseCall) {
        this.closeCalls += 1;
      }

      if (stepRes.distance < nearestDist) {
        nearestDist = stepRes.distance;
        nearestName = e.data.name;
      }

      // Position floating billboard group and always orient face toward camera horizontally
      const bobY = Math.sin(e.ai.bobPhase) * 0.16;
      const jitterX = stepRes.distance < 8 ? (Math.random() - 0.5) * 0.09 : 0;
      e.group.position.set(e.ai.x, 0, e.ai.z);
      e.faceMesh.position.set(jitterX, 1.72 + bobY, 0);
      e.auraMesh.position.set(jitterX, 1.72 + bobY, -0.08);
      e.faceMesh.rotation.z = Math.sin(e.ai.bobPhase * 0.7) * 0.06;

      _billboardQuat.setFromAxisAngle(_tmpVec.set(0, 1, 0), Math.atan2(this.player.x - e.ai.x, this.player.z - e.ai.z));
      e.group.quaternion.copy(_billboardQuat);

      // 3D positional monster footsteps + multi-clip random custom monster voice lines (no buzz!)
      const soundIntensity = Math.max(0, Math.min(1, 1 - stepRes.distance / 40));
      const enemySpeed = Math.hypot(e.ai.vx, e.ai.vz);
      this.audio.syncEnemySound(
        e.ai.id,
        e.ai.x,
        1.6,
        e.ai.z,
        e.data.soundPitch,
        soundIntensity,
        dt,
        e.data.soundClips,
        e.data.soundIntervalSec ?? 4.5,
        enemySpeed,
      );

      if (stepRes.caught) {
        this.triggerCaught(e);
        return;
      }
    }

    const dangerLevel = computeDangerLevel(nearestDist);
    this.audio.tickDangerEffects(dangerLevel, dt);
    if (dangerLevel > 0.65) {
      this.cameraTrauma = Math.max(this.cameraTrauma, (dangerLevel - 0.6) * 0.35);
    }

    // Broadcast local position to WebSocket room at ~15Hz
    if (this.mode === 'multiplayer' && this.callbacks.onLocalMoveBroadcast) {
      this.mpEmitAccum += dt;
      if (this.mpEmitAccum >= 0.065) {
        this.mpEmitAccum = 0;
        this.callbacks.onLocalMoveBroadcast(this.player.x, this.player.y, this.player.z, this.player.yaw, true);
      }
    }

    // Emit HUD state at <= 10Hz to decouple React from 60fps loop
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHudNow(nearestDist, nearestName, dangerLevel);
    }
  }

  private updateTitleTour(): void {
    const sp = tileToWorld(this.grid, this.grid.spawnTile.col, this.grid.spawnTile.row);
    const yaw = this.grid.spawnTile.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);

    const sway = Math.sin(this.elapsedTotal * 0.32) * 1.1;
    const breath = Math.cos(this.elapsedTotal * 0.45) * 0.18;
    const camX = sp.x + rx * sway;
    const camZ = sp.z + rz * sway;
    this.camera.position.set(camX, 1.9 + breath, camZ);

    const lookX = sp.x + fx * 12 + rx * (sway * 0.25);
    const lookZ = sp.z + fz * 12 + rz * (sway * 0.25);
    this.camera.lookAt(lookX, 1.55, lookZ);

    this.flashlight.position.copy(this.camera.position);
    this.flashlightTarget.position.set(lookX, 1.55, lookZ);

    // Gently bob showcase entity peering down the corridor
    for (const e of this.liveEnemies) {
      const bobY = Math.sin(this.elapsedTotal * 1.8) * 0.18;
      e.faceMesh.position.y = 1.72 + bobY;
      e.auraMesh.position.y = 1.72 + bobY;
      e.faceMesh.rotation.z = Math.sin(this.elapsedTotal * 1.3) * 0.05;
      _billboardQuat.setFromAxisAngle(_tmpVec.set(0, 1, 0), Math.atan2(camX - e.ai.x, camZ - e.ai.z));
      e.group.quaternion.copy(_billboardQuat);
    }
  }

  private triggerCaught(enemy: LiveEnemyVisual): void {
    this.pendingCatch = { enemy };
    this.jumpscareTimer = 0.55;
    this.cameraTrauma = 1.0;
    this.audio.playJumpscare();
    if (this.mode === 'multiplayer' && this.callbacks.onLocalCaughtBroadcast) {
      this.callbacks.onLocalCaughtBroadcast(enemy.data.name);
    }
  }

  private finalizeGameOver(killer: LiveEnemyVisual): void {
    this.screenState = 'gameover';
    document.body.dataset.state = 'gameover';
    this.exitPointerLock();
    this.audio.clearEnemySounds();
    this.audio.setPaused(true);

    const prevBest = getBestSurvivalTime(this.mapId);
    const isNewRecord = this.survivedSeconds > prevBest;
    const bestSeconds = isNewRecord ? this.survivedSeconds : prevBest;
    if (isNewRecord) {
      setBestSurvivalTime(this.mapId, this.survivedSeconds);
    }

    this.callbacks.onGameOver({
      survivedSeconds: this.survivedSeconds,
      bestSeconds,
      mapId: this.mapId,
      mode: this.mode,
      difficulty: this.settings.difficulty,
      enemyCount: this.liveEnemies.length,
      closeCalls: this.closeCalls,
      keysCollected: this.keysCollected,
      keysRequired: this.keysRequired,
      breakersFlipped: this.breakersFlipped,
      breakersRequired: this.breakersRequired,
      tapeCollected: this.tapeCollected,
      killerName: killer.data.name,
      killerImageDataUrl: killer.data.imageDataUrl,
      killerArchetype: killer.data.archetype,
      isNewRecord,
    });
  }

  private finalizeVictory(): void {
    this.screenState = 'victory';
    document.body.dataset.state = 'gameover';
    this.exitPointerLock();
    this.audio.clearEnemySounds();
    this.audio.playDoorUnlock();
    this.audio.setPaused(true);

    const prevBestEsc = getBestEscapeTime(this.mapId);
    const isNewRecord = prevBestEsc <= 0 || this.survivedSeconds < prevBestEsc;
    const bestEscapeSeconds = isNewRecord ? this.survivedSeconds : prevBestEsc;
    if (isNewRecord) {
      setBestEscapeTime(this.mapId, this.survivedSeconds);
    }

    this.callbacks.onVictory({
      clearSeconds: this.survivedSeconds,
      bestEscapeSeconds,
      mapId: this.mapId,
      nextMapId: getNextMapId(this.mapId),
      levelNumber: this.grid.meta.levelNumber,
      keysCollected: this.keysCollected,
      keysRequired: this.keysRequired,
      breakersFlipped: this.breakersFlipped,
      breakersRequired: this.breakersRequired,
      tapeCollected: this.tapeCollected,
      closeCalls: this.closeCalls,
      difficulty: this.settings.difficulty,
      isNewRecord,
    });
  }

  private computeBlip(targetX: number, targetZ: number, color: string): RadarBlip {
    const dx = targetX - this.player.x;
    const dz = targetZ - this.player.z;
    const dist = Math.hypot(dx, dz);
    const worldAngle = Math.atan2(-dx, -dz);
    const relAngle = worldAngle - this.player.yaw;
    return {
      angleRad: -relAngle,
      distNorm: Math.max(0.08, Math.min(1, dist / 52)),
      color,
    };
  }

  private emitHudNow(nearestDist = Infinity, nearestName = '', dangerLevel = 0): void {
    const blips = this.liveEnemies.map((e) =>
      this.computeBlip(e.ai.x, e.ai.z, e.data.accentColor || '#d92632'),
    );

    const keyBlips: RadarBlip[] = [];
    const breakerBlips: RadarBlip[] = [];
    let tapeBlip: RadarBlip | null = null;
    let doorBlip: RadarBlip | null = null;
    if (this.builtMap && (this.mode === 'escape' || this.mode === 'multiplayer')) {
      for (const kp of this.builtMap.keyPickups) {
        if (!kp.collected) {
          keyBlips.push(this.computeBlip(kp.x, kp.z, '#f5c542'));
        }
      }
      for (const bs of this.builtMap.breakerSwitches) {
        if (!bs.flipped) {
          breakerBlips.push(this.computeBlip(bs.x, bs.z, '#00e5ff'));
        }
      }
      if (this.builtMap.bonusTape && !this.builtMap.bonusTape.collected) {
        tapeBlip = this.computeBlip(this.builtMap.bonusTape.x, this.builtMap.bonusTape.z, '#e879f9');
      }
      doorBlip = this.computeBlip(
        this.builtMap.escapeDoor.x,
        this.builtMap.escapeDoor.z,
        this.doorUnlocked ? '#26d975' : '#ff4d4d',
      );
    }

    this.callbacks.onHudUpdate({
      survivedSeconds: this.survivedSeconds,
      stamina: this.player.stamina,
      isSprinting: this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight'),
      isGrounded: this.player.grounded,
      dangerLevel,
      nearestEnemyDistance: nearestDist,
      nearestEnemyName: nearestName,
      activeEnemyCount: this.liveEnemies.length,
      playerX: this.player.x,
      playerZ: this.player.z,
      playerYaw: this.player.yaw,
      pointerLocked: this.isPointerLocked,
      threatBlipAngles: blips,
      keyBlips,
      breakerBlips,
      tapeBlip,
      doorBlip,
      keysCollected: this.keysCollected,
      keysRequired: this.keysRequired,
      breakersFlipped: this.breakersFlipped,
      breakersRequired: this.breakersRequired,
      tapeCollected: this.tapeCollected,
      doorUnlocked: this.doorUnlocked,
      pickupToast: this.pickupToast,
      closeCalls: this.closeCalls,
      nextWaveIn: Math.max(0, Math.ceil(this.spawnTimer)),
      multiplayerCount: this.remotePlayers.size + 1,
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelLoop();
    this.resizeObserver.disconnect();
    this.unbindEvents();
    this.exitPointerLock();
    this.clearLiveEnemies();
    if (this.builtMap) this.builtMap.dispose();
    if (this.mapMats) {
      for (const d of this.mapMats.disposables) d.dispose();
    }
    this.enemyPlaneGeo.dispose();
    this.auraPlaneGeo.dispose();
    this.shadowDiscGeo.dispose();
    this.auraCanvasTex.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
