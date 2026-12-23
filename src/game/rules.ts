import type { DifficultyConfig, EnemyArchetype } from '../types/game';
import { worldToTile, tileToWorld, type MapGridDefinition } from './maps';
import { findGridPath, hasLineOfSight, type GridCoord } from './pathfinding';

export interface PlayerKinematics {
  x: number;
  y: number; // height of feet above ground (0 = standing)
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  grounded: boolean;
  stamina: number; // 0..1
  exhausted: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
}

export const PLAYER_CONSTANTS = {
  eyeHeight: 1.72,
  radius: 0.45,
  walkSpeed: 6.6,
  sprintSpeed: 11.2,
  groundAccel: 44,
  groundFriction: 11,
  airAccel: 14,
  jumpVelocity: 7.4,
  gravity: 19.5,
  coyoteTime: 0.12,
  jumpBufferTime: 0.14,
  staminaDrainRate: 0.19, // per second while sprinting (~5.3s full sprint)
  staminaRegenRate: 0.29, // per second while walking/idle
  staminaRecoverThreshold: 0.2,
};

export interface PlayerInputState {
  forward: number; // -1..1
  right: number; // -1..1
  sprint: boolean;
  jumpJustPressed: boolean;
  jumpHeld: boolean;
}

/**
 * Steps player vertical physics, coyote time, jump buffering, variable jump height,
 * stamina exhaustion, and horizontal ground/air velocity.
 */
export function stepPlayerKinematics(
  state: PlayerKinematics,
  input: PlayerInputState,
  rawDt: number,
): { steppedX: number; steppedZ: number; jumped: boolean; landed: boolean; isSprinting: boolean } {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const wasGrounded = state.grounded;
  let jumped = false;

  // Input buffering & coyote timers
  if (input.jumpJustPressed) {
    state.jumpBufferTimer = PLAYER_CONSTANTS.jumpBufferTime;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  if (state.grounded) {
    state.coyoteTimer = PLAYER_CONSTANTS.coyoteTime;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  // Movement wish direction relative to camera yaw (yaw=0 faces -Z)
  const sinY = Math.sin(state.yaw);
  const cosY = Math.cos(state.yaw);
  let wishX = -sinY * input.forward + cosY * input.right;
  let wishZ = -cosY * input.forward - sinY * input.right;
  const wishLen = Math.hypot(wishX, wishZ);
  const isMoving = wishLen > 0.01;
  if (wishLen > 1e-4) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  // Sprint & stamina rules
  let isSprinting = false;
  if (input.sprint && isMoving && !state.exhausted && state.stamina > 0.01) {
    isSprinting = true;
    state.stamina = Math.max(0, state.stamina - PLAYER_CONSTANTS.staminaDrainRate * dt);
    if (state.stamina <= 0) {
      state.exhausted = true;
    }
  } else {
    const regenBonus = isMoving ? 0.8 : 1.35;
    state.stamina = Math.min(1, state.stamina + PLAYER_CONSTANTS.staminaRegenRate * regenBonus * dt);
    if (state.exhausted && state.stamina >= PLAYER_CONSTANTS.staminaRecoverThreshold) {
      state.exhausted = false;
    }
  }

  const targetSpeed = isSprinting ? PLAYER_CONSTANTS.sprintSpeed : PLAYER_CONSTANTS.walkSpeed;
  const accel = state.grounded ? PLAYER_CONSTANTS.groundAccel : PLAYER_CONSTANTS.airAccel;

  if (isMoving) {
    state.vx += (wishX * targetSpeed - state.vx) * Math.min(1, accel * dt);
    state.vz += (wishZ * targetSpeed - state.vz) * Math.min(1, accel * dt);
  } else if (state.grounded) {
    const damp = Math.exp(-PLAYER_CONSTANTS.groundFriction * dt);
    state.vx *= damp;
    state.vz *= damp;
    if (Math.hypot(state.vx, state.vz) < 0.05) {
      state.vx = 0;
      state.vz = 0;
    }
  }

  // Execute buffered jump if within coyote window
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.vy = PLAYER_CONSTANTS.jumpVelocity;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    jumped = true;
  }

  // Variable jump height cut when player releases Space early while ascending
  if (!input.jumpHeld && state.vy > 2.2) {
    state.vy *= 0.86;
  }

  // Gravity & ground landing
  if (!state.grounded) {
    state.vy -= PLAYER_CONSTANTS.gravity * dt;
    state.y += state.vy * dt;
    if (state.y <= 0) {
      state.y = 0;
      state.vy = 0;
      state.grounded = true;
    }
  }

  const landed = !wasGrounded && state.grounded;
  return {
    steppedX: state.x + state.vx * dt,
    steppedZ: state.z + state.vz * dt,
    jumped,
    landed,
    isSprinting,
  };
}

export interface EnemyAIState {
  id: string;
  name: string;
  archetype: EnemyArchetype;
  speedMultiplier: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  mode: 'patrol' | 'alert' | 'chase' | 'stalk';
  seesPlayer: boolean;
  path: GridCoord[];
  repathTimer: number;
  alertBoost: number; // 0..1 acceleration buildup while chasing
  stuckTimer: number;
  lastDistToPlayer: number;
  bobPhase: number;
  windupTimer: number; // brief screech/telegraph when spotting player
  closeCallCooldown: number;
  spotCooldown?: number; // prevents spammy voice triggers when LoS flickers around corners
}

export interface EnemyStepResult {
  caught: boolean;
  distance: number;
  triggeredSpotTelegraph: boolean;
  triggeredCloseCall: boolean;
}

/**
 * Computes time-scaled difficulty ramp multiplier so early seconds feel fair and later waves escalate.
 */
export function computeDifficultyRamp(elapsedSeconds: number): number {
  const safe = Math.max(0, elapsedSeconds);
  // 0.82x during the first 10s -> 1.0x at 30s -> caps gently at 1.38x at 240s
  if (safe < 15) return 0.82 + (safe / 15) * 0.14;
  return Math.min(1.38, 0.96 + ((safe - 15) / 210) * 0.42);
}

/**
 * Computes target speed based on enemy archetype, distance, sightline, and alert buildup.
 * - chaser: relentless acceleration when approaching and closing line-of-sight
 * - stalker: unnervingly fast when outside sightline or far, pauses briefly on first spot then surges
 * - flanker: fast lateral interceptor aiming slightly ahead of the player's velocity
 */
export function computeEnemyTargetSpeed(
  enemy: EnemyAIState,
  diff: DifficultyConfig,
  elapsedSeconds: number,
  distanceToPlayer: number,
  playerLookingAtEnemy: boolean,
): number {
  const ramp = computeDifficultyRamp(elapsedSeconds);
  const base = diff.baseEnemySpeed * enemy.speedMultiplier * ramp;

  if (enemy.mode === 'patrol') {
    return base * 0.56;
  }

  // Approach acceleration increases tension as enemy gets closer
  const proximityFactor = Math.max(0, Math.min(1, 1 - distanceToPlayer / 30));
  const accelBoost = 1 + (diff.maxChaseAccel - 1) * (0.45 * enemy.alertBoost + 0.55 * proximityFactor);

  if (enemy.archetype === 'stalker') {
    if (playerLookingAtEnemy && distanceToPlayer > 7 && distanceToPlayer < 22) {
      return base * 0.42; // eerie slow creep when watched
    }
    return base * accelBoost * 1.12;
  }

  if (enemy.archetype === 'flanker') {
    return base * accelBoost * 1.05;
  }

  // chaser
  return base * accelBoost;
}

/**
 * Advances a single enemy AI entity using A* pathfinding around walls,
 * archetype-specific interception targets, sightline checks, and approach acceleration.
 */
export function stepEnemyAI(
  enemy: EnemyAIState,
  playerX: number,
  playerZ: number,
  playerVx: number,
  playerVz: number,
  playerYaw: number,
  grid: MapGridDefinition,
  diff: DifficultyConfig,
  elapsedSeconds: number,
  rawDt: number,
): EnemyStepResult {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const dx = playerX - enemy.x;
  const dz = playerZ - enemy.z;
  const dist = Math.hypot(dx, dz);

  enemy.lastDistToPlayer = dist;
  enemy.closeCallCooldown = Math.max(0, enemy.closeCallCooldown - dt);
  enemy.spotCooldown = Math.max(0, (enemy.spotCooldown ?? 0) - dt);

  const catchRadius = 1.02;
  if (dist <= catchRadius) {
    return { caught: true, distance: dist, triggeredSpotTelegraph: false, triggeredCloseCall: false };
  }

  // Check if player is roughly looking at this enemy (dot product with forward vector)
  const forwardX = -Math.sin(playerYaw);
  const forwardZ = -Math.cos(playerYaw);
  const toEnemyX = -dx / Math.max(dist, 0.001);
  const toEnemyZ = -dz / Math.max(dist, 0.001);
  const playerLookingAtEnemy = forwardX * toEnemyX + forwardZ * toEnemyZ > 0.65;

  const canSee = hasLineOfSight(grid, enemy.x, enemy.z, playerX, playerZ, diff.detectionRange);
  let triggeredSpotTelegraph = false;

  if (canSee) {
    if (!enemy.seesPlayer && (enemy.spotCooldown ?? 0) <= 0) {
      triggeredSpotTelegraph = true;
      enemy.spotCooldown = 2.6;
      if (enemy.mode === 'patrol') {
        enemy.windupTimer = 0.28;
      }
    }
    enemy.seesPlayer = true;
    enemy.mode = enemy.archetype === 'stalker' && playerLookingAtEnemy ? 'stalk' : 'chase';
    enemy.alertBoost = Math.min(1, enemy.alertBoost + dt * 0.45);
  } else {
    enemy.seesPlayer = false;
    // In horror Nextbot chase games enemies remain hunting once alerted, just slightly slower without LoS
    if (dist < diff.detectionRange * 1.45 || enemy.alertBoost > 0.25) {
      enemy.mode = 'alert';
      enemy.alertBoost = Math.max(0.25, enemy.alertBoost - dt * 0.08);
    } else {
      enemy.mode = 'patrol';
      enemy.alertBoost = Math.max(0, enemy.alertBoost - dt * 0.15);
    }
  }

  // Determine navigation target based on archetype
  let targetX = playerX;
  let targetZ = playerZ;

  if (enemy.archetype === 'flanker' && dist > 6) {
    // Lead the player slightly along velocity vector to cut off escape routes
    const leadTime = Math.min(1.1, dist / 10);
    targetX = playerX + playerVx * leadTime;
    targetZ = playerZ + playerVz * leadTime;
  }

  enemy.repathTimer -= dt;
  const shouldRepath = enemy.repathTimer <= 0 || enemy.path.length === 0;

  if (shouldRepath) {
    enemy.repathTimer = canSee ? 0.25 : 0.42;
    const startTile = worldToTile(grid, enemy.x, enemy.z);
    const goalTile = worldToTile(grid, targetX, targetZ);
    const path = findGridPath(grid, startTile, goalTile);
    enemy.path = path.length > 0 ? path : findGridPath(grid, startTile, worldToTile(grid, playerX, playerZ));
  }

  // Follow direct sightline when unobstructed & close, else follow next A* waypoint
  let moveToX = playerX;
  let moveToZ = playerZ;
  if (!canSee && enemy.path.length > 0) {
    const wp = enemy.path[0];
    const worldWp = tileToWorld(grid, wp.col, wp.row);
    moveToX = worldWp.x;
    moveToZ = worldWp.z;
    if (Math.hypot(moveToX - enemy.x, moveToZ - enemy.z) < grid.meta.tileSize * 0.42) {
      enemy.path.shift();
      if (enemy.path.length > 0) {
        const nextWp = tileToWorld(grid, enemy.path[0].col, enemy.path[0].row);
        moveToX = nextWp.x;
        moveToZ = nextWp.z;
      }
    }
  }

  const mdx = moveToX - enemy.x;
  const mdz = moveToZ - enemy.z;
  const mlen = Math.hypot(mdx, mdz);
  const targetSpeed = computeEnemyTargetSpeed(enemy, diff, elapsedSeconds, dist, playerLookingAtEnemy);

  if (enemy.windupTimer > 0) {
    enemy.windupTimer = Math.max(0, enemy.windupTimer - dt);
  }

  const effectiveSpeed = enemy.windupTimer > 0 ? targetSpeed * 0.3 : targetSpeed;
  if (mlen > 0.01) {
    const desiredVx = (mdx / mlen) * effectiveSpeed;
    const desiredVz = (mdz / mlen) * effectiveSpeed;
    const blend = Math.min(1, dt * 8.5);
    enemy.vx += (desiredVx - enemy.vx) * blend;
    enemy.vz += (desiredVz - enemy.vz) * blend;
  }

  enemy.x += enemy.vx * dt;
  enemy.z += enemy.vz * dt;
  enemy.bobPhase += dt * (4 + Math.hypot(enemy.vx, enemy.vz) * 0.95);

  const triggeredCloseCall = dist < 4.5 && dist > catchRadius && enemy.closeCallCooldown <= 0;
  if (triggeredCloseCall) {
    enemy.closeCallCooldown = 4.0;
  }

  return {
    caught: false,
    distance: dist,
    triggeredSpotTelegraph,
    triggeredCloseCall,
  };
}

/**
 * Formats seconds into MM:SS.d for horror HUD timers.
 */
export function formatSurvivalTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped - Math.floor(clamped)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

/**
 * Computes normalized horror danger intensity (0 = safe, 1 = imminent catch) from nearest enemy distance.
 */
export function computeDangerLevel(nearestDistance: number): number {
  if (!Number.isFinite(nearestDistance)) return 0;
  const start = 26;
  const lethal = 1.8;
  const norm = 1 - (nearestDistance - lethal) / (start - lethal);
  return Math.max(0, Math.min(1, norm));
}
