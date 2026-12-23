import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAP_ORDER,
  getPropHalfExtents,
  getSolidColliders,
  isSolidCell,
  parseMapGrid,
  tileToWorld,
} from './maps';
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
import { DIFFICULTY_CONFIGS, type CustomEnemy } from '../types/game';
import { mergeEntityRosters, parseAndValidateBackupJson } from '../utils/enemyStorage';
import {
  evaluateCircuitGrid,
  evaluateFrequencyMatch,
  evaluateKeypadGuess,
  generateCircuitPuzzle,
  generateFrequencyPuzzle,
  generateKeypadPuzzle,
  generateLightsPuzzle,
  generateSignalSequence,
  generateWirePatchPuzzle,
  getPuzzleKindForLevel,
  isCircuitSolved,
  isLightsSolved,
  isWirePatchSolved,
  toggleLightsCell,
} from './puzzles';
import {
  WEAPONS,
  WEAPON_ORDER,
  applyReload,
  computeBulletDamage,
  computeDynamicCrosshairSpreadPx,
  computeEnemyMaxHp,
  createInitialAmmoMap,
} from './weapons';

test('all twelve expanded maps parse cleanly with uniform rows, larger arenas, reachable objectives, and enemy spawns', () => {
  assert.equal(MAP_ORDER.length, 12, 'expected 12 levels including Backrooms, Dreamcore, Arcade, Subway, Library, and Bunker');
  for (const mapId of MAP_ORDER) {
    const grid = parseMapGrid(mapId);
    assert.ok(grid.width >= 24 && grid.height >= 22, `${mapId} should be expanded (${grid.width}x${grid.height})`);
    const worldW = grid.width * grid.meta.tileSize;
    const worldH = grid.height * grid.meta.tileSize;
    assert.ok(worldW >= 120 && worldH >= 110, `${mapId} physical footprint should exceed 120x110m (got ${worldW.toFixed(1)}x${worldH.toFixed(1)})`);
    for (let r = 0; r < grid.rows.length; r++) {
      assert.equal(grid.rows[r].length, grid.width, `${mapId} row ${r} must match grid width`);
    }
    assert.equal(
      isSolidCell(grid, grid.spawnTile.col, grid.spawnTile.row),
      false,
      `${mapId} player spawn must be open`,
    );
    assert.ok(grid.enemySpawns.length >= 6, `${mapId} has at least 6 enemy spawns after expansion`);
    assert.ok(grid.keyTiles.length >= 3, `${mapId} has at least 3 collectible keys`);
    assert.ok(grid.breakerTiles.length >= 2, `${mapId} has at least 2 power breakers`);
    assert.ok(grid.puzzleTiles.length >= 3, `${mapId} has at least 3 interactive puzzle terminals`);
    assert.ok(grid.tapeTile !== null, `${mapId} has a bonus signal tape`);
    assert.equal(
      isSolidCell(grid, grid.doorTile.col, grid.doorTile.row),
      false,
      `${mapId} escape door must be open`,
    );
    for (const kt of grid.keyTiles) {
      assert.equal(isSolidCell(grid, kt.col, kt.row), false, `${mapId} key tile must be open`);
      const kPath = findGridPath(grid, grid.spawnTile, kt, 3000);
      assert.ok(kPath.length > 0, `${mapId} key (${kt.col},${kt.row}) must be reachable`);
    }
    for (const bt of grid.breakerTiles) {
      assert.equal(isSolidCell(grid, bt.col, bt.row), false, `${mapId} breaker tile must be open`);
      const bPath = findGridPath(grid, grid.spawnTile, bt, 3000);
      assert.ok(bPath.length > 0, `${mapId} breaker (${bt.col},${bt.row}) must be reachable`);
    }
    for (const pt of grid.puzzleTiles) {
      assert.equal(isSolidCell(grid, pt.col, pt.row), false, `${mapId} puzzle tile must be open`);
      const pPath = findGridPath(grid, grid.spawnTile, pt, 3000);
      assert.ok(pPath.length > 0, `${mapId} puzzle terminal (${pt.col},${pt.row}) must be reachable`);
    }
    if (grid.tapeTile) {
      assert.equal(isSolidCell(grid, grid.tapeTile.col, grid.tapeTile.row), false, `${mapId} tape tile must be open`);
      assert.ok(findGridPath(grid, grid.spawnTile, grid.tapeTile, 3000).length > 0, `${mapId} tape must be reachable`);
    }
    const dPath = findGridPath(grid, grid.spawnTile, grid.doorTile, 3000);
    assert.ok(dPath.length > 0, `${mapId} escape door must be reachable`);
    assert.equal(
      verifyMapConnectivity(grid),
      true,
      `${mapId} must have unobstructed paths from every enemy spawn to player spawn`,
    );
  }
});

test('prop hitboxes accurately match rotated 3D mesh extents and breaker consoles', () => {
  const bunkerGrid = parseMapGrid('bunker');
  const colliders = getSolidColliders(bunkerGrid);
  const firstProp = bunkerGrid.propTiles[0];
  const propWorld = tileToWorld(bunkerGrid, firstProp.col, firstProp.row);
  const expected = getPropHalfExtents('bunker', bunkerGrid.meta.tileSize, 17);
  const match = colliders.find(
    (b) => Math.abs((b.minX + b.maxX) / 2 - propWorld.x) < 0.01 && Math.abs((b.minZ + b.maxZ) / 2 - propWorld.z) < 0.01,
  );
  assert.ok(match, 'expected collider centered on first bunker server rack');
  assert.ok(Math.abs((match!.maxX - match!.minX) / 2 - expected.hx) < 0.01, 'bunker rack width matches exact plinth');
  assert.ok(Math.abs((match!.maxZ - match!.minZ) / 2 - expected.hz) < 0.01, 'bunker rack depth matches exact plinth');

  // Verify fixed-size bunker server rack is NOT bloated to tileSize * 0.36
  assert.ok(expected.hx < 0.7 && expected.hz < 0.7, 'bunker rack hitbox must stay tight to visible cabinet');

  // Verify breaker console has physical collider
  const firstBreaker = bunkerGrid.breakerTiles[0];
  const brkWorld = tileToWorld(bunkerGrid, firstBreaker.col, firstBreaker.row);
  const brkBox = colliders.find(
    (b) => Math.abs((b.minX + b.maxX) / 2 - brkWorld.x) < 0.01 && Math.abs((b.minZ + b.maxZ) / 2 - brkWorld.z) < 0.01,
  );
  assert.ok(brkBox, 'breaker console should have solid hitbox');
});

test('A* pathfinding routes around solid obstacles without clipping walls', () => {
  const grid = parseMapGrid('school');
  const start = grid.enemySpawns[0];
  const goal = grid.spawnTile;
  const path = findGridPath(grid, start, goal, 3000);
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

  const jumpRes = stepPlayerKinematics(
    player,
    { forward: 1, right: 0, sprint: true, jumpJustPressed: true, jumpHeld: true },
    0.016,
  );
  assert.equal(jumpRes.jumped, true);
  assert.equal(player.grounded, false);
  assert.ok(player.vy > 5);
  assert.ok(player.stamina < 1, 'sprinting drains stamina');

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

test('enemy AI accelerates, triggers spot voice line on alert sightline reacquisition, and uses tight catch hitbox', () => {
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
    spotCooldown: 0,
  };

  const farSpeed = computeEnemyTargetSpeed(enemy, diff, 30, 22, false);
  const nearSpeed = computeEnemyTargetSpeed(enemy, diff, 30, 4, false);
  assert.ok(nearSpeed > farSpeed, 'chaser must accelerate when closing distance');

  const stalker: EnemyAIState = { ...enemy, archetype: 'stalker' };
  const watchedSpeed = computeEnemyTargetSpeed(stalker, diff, 30, 14, true);
  const unwatchedSpeed = computeEnemyTargetSpeed(stalker, diff, 30, 14, false);
  assert.ok(watchedSpeed < unwatchedSpeed, 'stalker must slow down when player looks directly at it');

  // Verify alert enemy reacquiring sightline triggers spot voice sound with cooldown
  const spawn = tileToWorld(grid, grid.spawnTile.col, grid.spawnTile.row);
  const spottingEnemy: EnemyAIState = {
    ...enemy,
    mode: 'alert',
    seesPlayer: false,
    spotCooldown: 0,
    x: spawn.x,
    z: spawn.z + 5.0,
  };
  const spotRes = stepEnemyAI(spottingEnemy, spawn.x, spawn.z, 0, 0, 0, grid, diff, 20, 0.016);
  assert.equal(spotRes.triggeredSpotTelegraph, true, 'fresh sighting from alert mode should trigger uploaded spot sound');
  assert.ok((spottingEnemy.spotCooldown ?? 0) > 1.5, 'spotCooldown should prevent spam');

  // Verify tight catch hitbox (1.20 misses, 0.95 catches)
  const missEnemy: EnemyAIState = { ...enemy, x: spawn.x, z: spawn.z + 1.2 };
  const missRes = stepEnemyAI(missEnemy, spawn.x, spawn.z, 0, 0, 0, grid, diff, 20, 0.016);
  assert.equal(missRes.caught, false, 'tight hitbox should not catch at 1.2m');

  const catchEnemy: EnemyAIState = { ...enemy, x: spawn.x, z: spawn.z + 0.95 };
  const catchRes = stepEnemyAI(catchEnemy, spawn.x, spawn.z, 0, 0, 0, grid, diff, 20, 0.016);
  assert.equal(catchRes.caught, true, 'tight hitbox must catch at 0.95m');
});

test('mergeEntityRosters preserves custom player cards across updates and queues unsynced cards for permanent save', () => {
  const mk = (id: string, name: string, updatedAt: number, isPreset = false): CustomEnemy => ({
    id,
    name,
    imageDataUrl: 'data:image/png;base64,AA==',
    cropFocusX: 0.5,
    cropFocusY: 0.5,
    cropZoom: 1,
    speedMultiplier: 1,
    archetype: 'chaser',
    enabled: true,
    isPreset,
    accentColor: '#d92632',
    soundPitch: 1,
    soundClips: [],
    soundNames: [],
    soundIntervalSec: 4.5,
    createdAt: 1000,
    updatedAt,
  });

  const local = [mk('preset-smiler', 'Smiler', 100, true), mk('custom-bob', 'Bob', 500, false)];
  const server = [mk('custom-alex', 'Alex', 300, false)];
  const { merged, toPushToServer } = mergeEntityRosters(local, server, new Set());
  assert.equal(merged.length, 3, 'all cards from both local and server must be preserved');
  assert.ok(merged.some((e) => e.id === 'custom-bob'), 'local custom card survives update');
  assert.ok(merged.some((e) => e.id === 'custom-alex'), 'server card loads for all players');
  assert.equal(toPushToServer.length, 1);
  assert.equal(toPushToServer[0].id, 'custom-bob', 'unsynced local custom card is pushed to server file');
});

test('line of sight detects unobstructed corridors and respects walls', () => {
  const grid = parseMapGrid('parking');
  const spawn = tileToWorld(grid, grid.spawnTile.col, grid.spawnTile.row);
  assert.equal(hasLineOfSight(grid, spawn.x, spawn.z, spawn.x - 4, spawn.z), true);
  const outsideWall = tileToWorld(grid, 0, 0);
  assert.equal(hasLineOfSight(grid, spawn.x, spawn.z, outsideWall.x, outsideWall.z), false);
});

test('danger level, difficulty ramp, and survival clock formatting behave predictably', () => {
  assert.equal(computeDangerLevel(32), 0);
  assert.equal(computeDangerLevel(1.5), 1);
  assert.ok(computeDangerLevel(10) > 0.5 && computeDangerLevel(10) < 0.8);
  assert.ok(computeDifficultyRamp(5) < computeDifficultyRamp(120));
  assert.equal(formatSurvivalTime(65.4), '01:05.4');
});

test('in-map puzzle generators and validators cover all 6 puzzle types', () => {
  assert.equal(getPuzzleKindForLevel(1), 'keypad');
  assert.equal(getPuzzleKindForLevel(2), 'circuit');
  assert.equal(getPuzzleKindForLevel(3), 'sequence');
  assert.equal(getPuzzleKindForLevel(4), 'wires');
  assert.equal(getPuzzleKindForLevel(5), 'frequency');
  assert.equal(getPuzzleKindForLevel(6), 'lights');
  assert.equal(getPuzzleKindForLevel(7), 'keypad');

  // Keypad Mastermind evaluation
  const kp = generateKeypadPuzzle(42);
  assert.equal(kp.targetCode.length, 4);
  assert.equal(new Set(kp.targetCode.split('')).size, 4, 'keypad digits are unique');
  const exactRes = evaluateKeypadGuess(kp.targetCode, kp.targetCode);
  assert.equal(exactRes.solved, true);
  assert.deepEqual(exactRes.feedback, ['exact', 'exact', 'exact', 'exact']);

  const partial = evaluateKeypadGuess('1234', '1499');
  assert.equal(partial.solved, false);
  assert.deepEqual(partial.feedback, ['exact', 'present', 'miss', 'miss']);

  // Circuit puzzle starts unsolved and can be solved by rotating tiles
  for (let seed = 1; seed <= 12; seed++) {
    const grid = generateCircuitPuzzle(seed);
    assert.equal(isCircuitSolved(grid), false, `circuit seed ${seed} must start unsolved`);
    // Brute-force check that a valid solution exists via cell rotations along the 5-tile path
    const copy = grid.map((row) => row.map((c) => ({ ...c })));
    let found = false;
    // Variant 0 uses (1,0),(0,0),(0,1),(0,2),(1,2); Variant 1 uses (1,0),(2,0),(2,1),(1,1),(1,2)
    const paths = [
      [[1, 0], [0, 0], [0, 1], [0, 2], [1, 2]],
      [[1, 0], [2, 0], [2, 1], [1, 1], [1, 2]],
    ];
    for (const p of paths) {
      if (found) break;
      const testSolve = (idx: number) => {
        if (found) return;
        if (idx === p.length) {
          if (evaluateCircuitGrid(copy).solved) found = true;
          return;
        }
        const [r, c] = p[idx];
        const orig = copy[r][c].rotation;
        for (let rot = 0; rot < 4; rot++) {
          copy[r][c].rotation = rot;
          testSolve(idx + 1);
          if (found) return;
        }
        copy[r][c].rotation = orig;
      };
      testSolve(0);
    }
    assert.equal(found, true, `circuit seed ${seed} must have a reachable rotation solution`);
  }

  // Signal lock sequence has exact length and no immediate duplicates
  const seq = generateSignalSequence(99, 5);
  assert.equal(seq.length, 5);
  for (let i = 1; i < seq.length; i++) {
    assert.notEqual(seq[i], seq[i - 1], 'sequence should not repeat identical consecutive pads');
  }

  // Wire patch panel is never identity and validates exact color pairing
  for (let seed = 1; seed <= 10; seed++) {
    const wp = generateWirePatchPuzzle(seed);
    assert.equal(wp.rightOrder.length, 4);
    assert.equal(new Set(wp.rightOrder).size, 4, 'wire slots contain each color once');
    assert.equal(
      wp.rightOrder.every((v, i) => v === i),
      false,
      `wire patch seed ${seed} should not start trivially straight`,
    );
    const solvedConn: Record<number, number> = {};
    wp.rightOrder.forEach((colorIdx, slot) => {
      solvedConn[colorIdx] = slot;
    });
    assert.equal(isWirePatchSolved(solvedConn, wp.rightOrder), true);
    assert.equal(isWirePatchSolved({}, wp.rightOrder), false);
  }

  // Frequency tuner evaluates exact match and drift accurately
  const target = generateFrequencyPuzzle(17);
  assert.equal(evaluateFrequencyMatch(target, target).solved, true);
  assert.equal(evaluateFrequencyMatch(target, target).accuracy, 1);
  const farCurrent = { amp: target.amp > 55 ? 20 : 90, freq: target.freq > 3 ? 1 : 6, phase: target.phase > 50 ? 0 : 100 };
  assert.equal(evaluateFrequencyMatch(target, farCurrent).solved, false);
  assert.ok(evaluateFrequencyMatch(target, farCurrent).accuracy < 0.5);

  // Power Matrix (Lights Out) starts unsolved and toggles orthogonal neighbors cleanly
  for (let seed = 1; seed <= 10; seed++) {
    const board = generateLightsPuzzle(seed);
    assert.equal(board.length, 3);
    assert.equal(isLightsSolved(board), false, `lights seed ${seed} must start unsolved`);
  }
  const allOn = [
    [true, true, true],
    [true, true, true],
    [true, true, true],
  ];
  const toggled = toggleLightsCell(allOn, 1, 1);
  assert.equal(toggled[1][1], false);
  assert.equal(toggled[0][1], false);
  assert.equal(toggled[2][1], false);
  assert.equal(toggled[1][0], false);
  assert.equal(toggled[1][2], false);
  assert.equal(toggled[0][0], true, 'corner diagonal must remain untouched');
  const toggledBack = toggleLightsCell(toggled, 1, 1);
  assert.equal(isLightsSolved(toggledBack), true, 'toggling same cell twice restores solved board');
});

test('shooter weapon math handles ammo initialization, reloads, headshots, falloff, and ADS spread', () => {
  assert.deepEqual(WEAPON_ORDER, ['pistol', 'shotgun', 'smg']);
  const ammo = createInitialAmmoMap();
  assert.equal(ammo.pistol.mag, WEAPONS.pistol.magSize);
  assert.equal(ammo.shotgun.reserve, WEAPONS.shotgun.startingReserve);
  assert.equal(ammo.smg.mag, WEAPONS.smg.magSize);

  const partial = applyReload({ mag: 4, reserve: 5 }, WEAPONS.pistol.magSize);
  assert.equal(partial.reloaded, 5);
  assert.equal(partial.next.mag, 9);
  assert.equal(partial.next.reserve, 0);

  const full = applyReload({ mag: 2, reserve: 40 }, WEAPONS.pistol.magSize);
  assert.equal(full.reloaded, 10);
  assert.equal(full.next.mag, 12);
  assert.equal(full.next.reserve, 30);

  assert.ok(computeEnemyMaxHp('nightmare', 'chaser') > computeEnemyMaxHp('normal', 'chaser'));
  assert.ok(computeEnemyMaxHp('normal', 'chaser') > computeEnemyMaxHp('easy', 'chaser'));
  assert.ok(computeEnemyMaxHp('normal', 'chaser') > computeEnemyMaxHp('normal', 'flanker'));

  const bodyClose = computeBulletDamage(WEAPONS.pistol, 5, false);
  const headClose = computeBulletDamage(WEAPONS.pistol, 5, true);
  assert.equal(bodyClose, WEAPONS.pistol.damage);
  assert.equal(headClose, Math.round(WEAPONS.pistol.damage * 1.75));

  const bodyFar = computeBulletDamage(WEAPONS.shotgun, 200, false);
  assert.equal(bodyFar, Math.round(WEAPONS.shotgun.damage * 0.45), 'falloff clamps at 45%');

  const hipSpread = computeDynamicCrosshairSpreadPx(WEAPONS.shotgun, false, 6, 0.5);
  const adsSpread = computeDynamicCrosshairSpreadPx(WEAPONS.shotgun, true, 6, 0.5);
  assert.ok(adsSpread < hipSpread, 'ADS aiming tightens crosshair spread');
});

test('backup JSON parser preserves monsters and sound clips while dropping unsafe media URLs', () => {
  const validPayload = {
    format: 'friends-exe-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    enemies: [
      {
        id: 'custom-dave',
        name: 'Dave',
        imageDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
        originalImageDataUrl: 'data:image/webp;base64,UklGRg==',
        cropFocusX: 0.4,
        cropFocusY: 0.3,
        cropZoom: 1.5,
        speedMultiplier: 1.2,
        archetype: 'flanker',
        enabled: true,
        accentColor: '#5fa4ad',
        soundPitch: 0.85,
        soundClips: [
          {
            id: 'clip-1',
            name: 'Hey!',
            dataUrl: 'data:audio/mpeg;base64,SUQz',
            mimeType: 'audio/mpeg',
          },
          {
            id: 'bad-clip',
            name: 'Evil',
            dataUrl: 'javascript:alert(1)',
            mimeType: 'audio/mpeg',
          },
        ],
        soundIntervalSec: 3.5,
      },
      {
        id: 'bad-img',
        name: 'Invalid',
        imageDataUrl: 'https://evil.example/a.png',
      },
    ],
    settings: { showFps: false, graphicsQuality: 'high' },
    clearedLevels: ['backrooms', 'poolrooms'],
    bestSurvival: { backrooms: 120.5 },
    bestEscape: { backrooms: 64.2 },
  };

  const parsed = parseAndValidateBackupJson(JSON.stringify(validPayload));
  assert.equal(parsed.enemies.length, 1, 'drops enemy with invalid non-data image URL');
  assert.equal(parsed.enemies[0].id, 'custom-dave');
  assert.equal(parsed.enemies[0].soundClips?.length, 1, 'preserves valid audio clip and drops unsafe clip');
  assert.equal(parsed.totalClips, 1);
  assert.equal(parsed.bestSurvival.backrooms, 120.5);
  assert.equal(parsed.bestEscape.backrooms, 64.2);
  assert.deepEqual(parsed.clearedLevels, ['backrooms', 'poolrooms']);
  assert.equal(parsed.settings?.showFps, false);

  assert.throws(() => parseAndValidateBackupJson('not json'));
  assert.throws(() => parseAndValidateBackupJson('{"foo":"bar"}'));
});
