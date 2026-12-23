import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_ORDER, parseMapGrid, getSolidColliders, isSolidCell, tileToWorld } from './maps';
import { findGridPath, hasLineOfSight, resolveCircleCollisions, verifyMapConnectivity } from './pathfinding';
import {
  PLAYER_CONSTANTS,
  computeDangerLevel,
  computeDifficultyRamp,
  computeEnemyTargetSpeed,
  formatSurvivalTime,
  stepEnemyAI,
  stepPlayerKinematics,
  type EnemyAIState,
  type PlayerKinematics,
} from './rules';
import { DIFFICULTY_CONFIGS } from '../types/game';

test('all twelve maps parse cleanly, have open player spawns, reachable keys, breakers, tapes, escape doors, and enemy spawns', () => {
  assert.equal(MAP_ORDER.length, 12, 'expected 12 levels including Backrooms, Dreamcore, Arcade, Subway, Library, and Bunker');
  for (const mapId of MAP_ORDER) {
    const grid = parseMapGrid(mapId);
    assert.ok(grid.width >= 18 && grid.height >= 16, `${mapId} dimensions valid`);
    assert.equal(
      isSolidCell(grid, grid.spawnTile.col, grid.spawnTile.row),
      false,
      `${mapId} player spawn must be open`,
    );
    assert.ok(grid.enemySpawns.length >= 4, `${mapId} has at least 4 enemy spawns`);
    assert.ok(grid.keyTiles.length >= 3, `${mapId} has at least 3 collectible keys`);
    assert.ok(grid.breakerTiles.length >= 2, `${mapId} has at least 2 power breakers`);
    assert.ok(grid.tapeTile !== null, `${mapId} has a bonus signal tape`);
    assert.equal(
      isSolidCell(grid, grid.doorTile.col, grid.doorTile.row),
      false,
      `${mapId} escape door must be open`,
    );
    for (const kt of grid.keyTiles) {
      assert.equal(isSolidCell(grid, kt.col, kt.row), false, `${mapId} key tile must be open`);
      const kPath = findGridPath(grid, grid.spawnTile, kt);
      assert.ok(kPath.length > 0, `${mapId} key (${kt.col},${kt.row}) must be reachable`);
    }
    for (const bt of grid.breakerTiles) {
      assert.equal(isSolidCell(grid, bt.col, bt.row), false, `${mapId} breaker tile must be open`);
      const bPath = findGridPath(grid, grid.spawnTile, bt);
      assert.ok(bPath.length > 0, `${mapId} breaker (${bt.col},${bt.row}) must be reachable`);
    }
    if (grid.tapeTile) {
      assert.equal(isSolidCell(grid, grid.tapeTile.col, grid.tapeTile.row), false, `${mapId} tape tile must be open`);
      assert.ok(findGridPath(grid, grid.spawnTile, grid.tapeTile).length > 0, `${mapId} tape must be reachable`);
    }
    const dPath = findGridPath(grid, grid.spawnTile, grid.doorTile);
    assert.ok(dPath.length > 0, `${mapId} escape door must be reachable`);
    assert.equal(
      verifyMapConnectivity(grid),
      true,
      `${mapId} must have unobstructed paths from every enemy spawn to player spawn`,
    );
  }
});

test('A* pathfinding routes around solid obstacles without clipping walls', () => {
  const grid = parseMapGrid('school');
  const start = grid.enemySpawns[0];
  const goal = grid.spawnTile;
  const path = findGridPath(grid, start, goal);
  assert.ok(path.length > 0, 'path must be non-empty');
  for (const step of path) {
    assert.equal(isSolidCell(grid, step.col, step.row), false, 'waypoint must never enter solid cell');
  }
  const last = path[path.length - 1];
  assert.equal(last.col, goal.col);
  assert.equal(last.row, goal.row);
});

test('circle-vs-AABB collision smoothly pushes player out of walls without tunneling', () => {
  const grid = parseMapGrid('school');
  const colliders = getSolidColliders(grid);
  // Pick a wall cell center and verify collision resolves outside it
  const wallPos = tileToWorld(grid, 0, 0);
  const res = resolveCircleCollisions(wallPos.x, wallPos.z, PLAYER_CONSTANTS.radius, colliders);
  assert.equal(res.collided, true);
  assert.ok(Math.hypot(res.x - wallPos.x, res.z - wallPos.z) > 0.1);
});

test('player kinematics support sprint stamina drain, exhaustion recovery, and jumping with gravity', () => {
  const player: PlayerKinematics = {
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

  // Trigger jump
  const jumpRes = stepPlayerKinematics(
    player,
    { forward: 1, right: 0, sprint: true, jumpJustPressed: true, jumpHeld: true },
    0.016,
  );
  assert.equal(jumpRes.jumped, true);
  assert.equal(player.grounded, false);
  assert.ok(player.vy > 5);
  assert.ok(player.stamina < 1, 'sprinting drains stamina');

  // Step until landing
  let landed = false;
  for (let i = 0; i < 90; i++) {
    const r = stepPlayerKinematics(
      player,
      { forward: 0, right: 0, sprint: false, jumpJustPressed: false, jumpHeld: false },
      0.016,
    );
    if (r.landed) {
      landed = true;
      break;
    }
  }
  assert.equal(landed, true, 'player must land back on ground under gravity');
  assert.equal(player.y, 0);
});

test('enemy AI accelerates when approaching, distinguishes archetypes, and catches player at lethal distance', () => {
  const grid = parseMapGrid('supermarket');
  const diff = DIFFICULTY_CONFIGS.normal;
  const enemy: EnemyAIState = {
    id: 'e1',
    name: 'TestFriend',
    archetype: 'chaser',
    speedMultiplier: 1.0,
    x: 0,
    z: 10,
    vx: 0,
    vz: 0,
    mode: 'chase',
    seesPlayer: true,
    path: [],
    repathTimer: 0,
    alertBoost: 0.9,
    stuckTimer: 0,
    lastDistToPlayer: 10,
    bobPhase: 0,
    windupTimer: 0,
    closeCallCooldown: 0,
  };

  const farSpeed = computeEnemyTargetSpeed(enemy, diff, 30, 22, false);
  const nearSpeed = computeEnemyTargetSpeed(enemy, diff, 30, 4, false);
  assert.ok(nearSpeed > farSpeed, 'chaser must accelerate when closing distance');

  // Stalker creeps slower when watched at medium range
  const stalker: EnemyAIState = { ...enemy, archetype: 'stalker' };
  const watchedSpeed = computeEnemyTargetSpeed(stalker, diff, 30, 14, true);
  const unwatchedSpeed = computeEnemyTargetSpeed(stalker, diff, 30, 14, false);
  assert.ok(watchedSpeed < unwatchedSpeed, 'stalker must slow down when player looks directly at it');

  // Verify lethal catch detection
  const catchRes = stepEnemyAI(enemy, 0, 10.8, 0, 0, 0, grid, diff, 20, 0.016);
  assert.equal(catchRes.caught, true);
});

test('line of sight detects unobstructed corridors and respects walls', () => {
  const grid = parseMapGrid('parking');
  const spawn = tileToWorld(grid, grid.spawnTile.col, grid.spawnTile.row);
  assert.equal(hasLineOfSight(grid, spawn.x, spawn.z, spawn.x - 4, spawn.z), true);
  const outsideWall = tileToWorld(grid, 0, 0);
  assert.equal(hasLineOfSight(grid, spawn.x, spawn.z, outsideWall.x, outsideWall.z), false);
});

test('danger level, difficulty ramp, and survival clock formatting behave predictably', () => {
  assert.equal(computeDangerLevel(30), 0);
  assert.equal(computeDangerLevel(1.5), 1);
  assert.ok(computeDangerLevel(10) > 0.4 && computeDangerLevel(10) < 0.7);
  assert.ok(computeDifficultyRamp(5) < computeDifficultyRamp(120));
  assert.equal(formatSurvivalTime(65.4), '01:05.4');
});
