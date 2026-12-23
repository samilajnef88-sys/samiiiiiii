export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover' | 'victory';

export type GameMode = 'escape' | 'survival' | 'endless' | 'custom' | 'multiplayer';

export type DifficultyLevel = 'easy' | 'normal' | 'nightmare';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type EnemyArchetype = 'chaser' | 'stalker' | 'flanker';

export type MapId =
  | 'backrooms'
  | 'poolrooms'
  | 'cloudcore'
  | 'school'
  | 'supermarket'
  | 'parking'
  | 'hospital'
  | 'maze'
  | 'arcade'
  | 'subway'
  | 'library'
  | 'bunker';

export type ModalId = 'none' | 'entities' | 'maps' | 'multiplayer' | 'settings' | 'profile' | 'friends';

export type FootstepSurface = 'carpet' | 'water_tile' | 'marble' | 'wood' | 'concrete';

export type PlayerStyleId = 'survivor' | 'hoodie' | 'hazmat' | 'scout';
export type PlayerAccessoryId = 'none' | 'headset' | 'backpack' | 'halo';

export interface PlayerAppearance {
  suitColor: string;
  visorColor: string;
  style: PlayerStyleId;
  accessory: PlayerAccessoryId;
}

export interface LocalPlayerProfile {
  playerId: string;
  name: string;
  friendCode: string;
  appearance: PlayerAppearance;
}

export const DEFAULT_APPEARANCE: PlayerAppearance = {
  suitColor: '#3b6ea5',
  visorColor: '#ffe8a8',
  style: 'survivor',
  accessory: 'backpack',
};

export interface FriendEntry {
  playerId: string;
  name: string;
  friendCode: string;
  appearance: PlayerAppearance;
  online: boolean;
  inRoomCode?: string | null;
}

export interface FriendRequestEntry {
  id: string;
  fromId: string;
  fromName: string;
  fromCode: string;
  fromAppearance: PlayerAppearance;
  toId: string;
  toName: string;
  toCode: string;
  createdAt: number;
}

export interface RoomInviteNotice {
  id: string;
  fromName: string;
  roomCode: string;
  mapId: MapId;
}

export interface EnemySoundClip {
  id: string;
  name: string;
  /** Audio file data URL (MP3, WAV, OGG, WEBM, M4A) stored locally in IndexedDB. */
  dataUrl: string;
  mimeType: string;
}

export interface CustomEnemy {
  id: string;
  name: string;
  /** Square cropped data URL (PNG/WEBP preserving alpha transparency). */
  imageDataUrl: string;
  /** Original uncropped image data URL so player can re-crop later. */
  originalImageDataUrl?: string;
  /** Normalized crop settings (0 = top/left, 0.5 = center, 1 = bottom/right). */
  cropFocusX: number;
  cropFocusY: number;
  cropZoom: number;
  /** Speed multiplier relative to difficulty baseline (0.5 - 1.8). */
  speedMultiplier: number;
  /** Movement/decision AI behavior archetype. */
  archetype: EnemyArchetype;
  /** Whether enabled in Custom Hunt mode. */
  enabled: boolean;
  /** Whether this enemy is a built-in starter portrait. */
  isPreset?: boolean;
  /** Accent tint for subtle aura/radar dot (hex). */
  accentColor: string;
  /** Sound pitch multiplier (0.6 - 1.6) for varied creepy voice/drones. */
  soundPitch: number;
  /** Multiple custom uploaded audio clips spoken randomly while chasing. */
  soundClips?: EnemySoundClip[];
  /** Display names metadata. */
  soundNames?: string[];
  /** Average seconds between random spoken chase clips (2.0 - 10). */
  soundIntervalSec?: number;
  createdAt: number;
  updatedAt: number;
}

export type PuzzleKind = 'keypad' | 'circuit' | 'sequence' | 'wires' | 'frequency' | 'lights';

export type WeaponId = 'pistol' | 'shotgun' | 'smg';

export type HitMarkerKind = 'none' | 'hit' | 'crit' | 'kill';

export interface ActivePuzzlePrompt {
  id: string;
  kind: PuzzleKind;
  label: string;
}

export interface GameSettings {
  mouseSensitivity: number; // 0.3 - 2.5
  fov: number; // 65 - 100
  masterVolume: number; // 0 - 1
  muted: boolean;
  glitchIntensity: number; // 0 - 1
  invertY: boolean;
  headBob: boolean;
  showFps: boolean;
  shooterEnabled: boolean;
  difficulty: DifficultyLevel;
  graphicsQuality: GraphicsQuality;
}

export interface DifficultyConfig {
  id: DifficultyLevel;
  label: string;
  subtitle: string;
  baseEnemySpeed: number;
  maxChaseAccel: number;
  detectionRange: number;
  initialEnemies: number;
  maxEnemies: number;
  spawnIntervalSec: number;
}

export const DIFFICULTY_CONFIGS: Record<DifficultyLevel, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    subtitle: 'Slow stalkers, generous stamina, wider warning radius',
    baseEnemySpeed: 4.1,
    maxChaseAccel: 1.25,
    detectionRange: 24,
    initialEnemies: 1,
    maxEnemies: 4,
    spawnIntervalSec: 34,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    subtitle: 'Relentless pursuit, faster acceleration, balanced fog',
    baseEnemySpeed: 5.5,
    maxChaseAccel: 1.48,
    detectionRange: 32,
    initialEnemies: 2,
    maxEnemies: 6,
    spawnIntervalSec: 24,
  },
  nightmare: {
    id: 'nightmare',
    label: 'Nightmare',
    subtitle: 'Aggressive flankers, brutal acceleration, suffocating dark',
    baseEnemySpeed: 6.9,
    maxChaseAccel: 1.68,
    detectionRange: 40,
    initialEnemies: 3,
    maxEnemies: 8,
    spawnIntervalSec: 16,
  },
};

export const DEFAULT_SETTINGS: GameSettings = {
  mouseSensitivity: 1.0,
  fov: 78,
  masterVolume: 0.78,
  muted: false,
  glitchIntensity: 0.85,
  invertY: false,
  headBob: true,
  showFps: true,
  shooterEnabled: false,
  difficulty: 'normal',
  graphicsQuality: 'medium',
};

export interface GameOverSnapshot {
  survivedSeconds: number;
  bestSeconds: number;
  mapId: MapId;
  mode: GameMode;
  difficulty: DifficultyLevel;
  enemyCount: number;
  closeCalls: number;
  kills: number;
  headshots: number;
  keysCollected: number;
  keysRequired: number;
  breakersFlipped: number;
  breakersRequired: number;
  puzzlesSolved: number;
  puzzlesRequired: number;
  tapeCollected: boolean;
  killerName: string;
  killerImageDataUrl: string;
  killerArchetype: EnemyArchetype;
  isNewRecord: boolean;
}

export interface VictorySnapshot {
  clearSeconds: number;
  bestEscapeSeconds: number;
  mapId: MapId;
  nextMapId: MapId | null;
  levelNumber: number;
  keysCollected: number;
  keysRequired: number;
  breakersFlipped: number;
  breakersRequired: number;
  puzzlesSolved: number;
  puzzlesRequired: number;
  tapeCollected: boolean;
  closeCalls: number;
  kills: number;
  headshots: number;
  difficulty: DifficultyLevel;
  isNewRecord: boolean;
}

export interface RadarBlip {
  angleRad: number;
  distNorm: number;
  color: string;
}

export interface HudSnapshot {
  survivedSeconds: number;
  stamina: number; // 0..1
  isSprinting: boolean;
  isGrounded: boolean;
  dangerLevel: number; // 0..1 proximity terror
  nearestEnemyDistance: number;
  nearestEnemyName: string;
  activeEnemyCount: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  pointerLocked: boolean;
  threatBlipAngles: RadarBlip[];
  keyBlips: RadarBlip[];
  breakerBlips: RadarBlip[];
  puzzleBlips: RadarBlip[];
  tapeBlip: RadarBlip | null;
  doorBlip: RadarBlip | null;
  keysCollected: number;
  keysRequired: number;
  breakersFlipped: number;
  breakersRequired: number;
  puzzlesSolved: number;
  puzzlesRequired: number;
  nearbyPuzzle: ActivePuzzlePrompt | null;
  tapeCollected: boolean;
  doorUnlocked: boolean;
  pickupToast: string;
  closeCalls: number;
  nextWaveIn: number;
  multiplayerCount: number;
  fps: number;
  shooterEnabled: boolean;
  activeWeaponId: WeaponId;
  activeWeaponName: string;
  magAmmo: number;
  magSize: number;
  reserveAmmo: number;
  isReloading: boolean;
  reloadProgress: number;
  isAiming: boolean;
  crosshairSpread: number;
  hitMarkerKind: HitMarkerKind;
  kills: number;
  headshots: number;
  ammoBlips: RadarBlip[];
}

export interface MapThemeMeta {
  id: MapId;
  levelNumber: number;
  name: string;
  shortName: string;
  collectionTag: 'Backrooms' | 'Dreamcore' | 'Found Footage';
  subtitle: string;
  locationCode: string;
  keyItemName: string;
  surface: FootstepSurface;
  fogHex: number;
  fogCss: string;
  fogDensity: number;
  ceilingHeight: number;
  tileSize: number;
  keyLightHex: number;
  keyLightIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  accentHex: string;
  flashlightIntensity: number;
  flashlightColor: number;
  ambientTone:
    | 'fluorescent'
    | 'sodium'
    | 'emergency'
    | 'clinical'
    | 'void'
    | 'backrooms'
    | 'poolrooms'
    | 'dreamcore'
    | 'neon'
    | 'subway'
    | 'library'
    | 'bunker';
  previewGradient: string;
}

export interface MultiplayerPlayerState {
  id: string;
  playerId?: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  alive: boolean;
  color: string;
  appearance?: PlayerAppearance;
}

export interface MultiplayerRoomState {
  roomCode: string;
  hostId: string;
  mapId: MapId;
  difficulty: DifficultyLevel;
  status: 'lobby' | 'playing';
  players: MultiplayerPlayerState[];
  enemies: Array<{ id: string; name: string; archetype: EnemyArchetype; accentColor: string }>;
}

export interface ServerToClientMessage {
  type:
    | 'room:created'
    | 'room:joined'
    | 'room:state'
    | 'room:error'
    | 'player:moved'
    | 'player:left'
    | 'player:caught'
    | 'game:started'
    | 'friends:state'
    | 'friend:invite'
    | 'entities:updated';
  clientId?: string;
  room?: MultiplayerRoomState;
  playerId?: string;
  x?: number;
  y?: number;
  z?: number;
  yaw?: number;
  alive?: boolean;
  killerName?: string;
  message?: string;
  friends?: FriendEntry[];
  incomingRequests?: FriendRequestEntry[];
  outgoingRequests?: FriendRequestEntry[];
  onlinePlayers?: FriendEntry[];
  invite?: RoomInviteNotice;
  entities?: CustomEnemy[];
}

export interface ClientToServerMessage {
  type:
    | 'player:hello'
    | 'room:create'
    | 'room:join'
    | 'room:leave'
    | 'room:update'
    | 'game:start'
    | 'player:move'
    | 'player:caught'
    | 'friend:request'
    | 'friend:respond'
    | 'friend:remove'
    | 'friend:invite';
  playerId?: string;
  friendCode?: string;
  appearance?: PlayerAppearance;
  targetQuery?: string;
  requestId?: string;
  accept?: boolean;
  targetPlayerId?: string;
  roomCode?: string;
  playerName?: string;
  mapId?: MapId;
  difficulty?: DifficultyLevel;
  enemies?: Array<{ id: string; name: string; archetype: EnemyArchetype; accentColor: string }>;
  x?: number;
  y?: number;
  z?: number;
  yaw?: number;
  alive?: boolean;
  killerName?: string;
}
