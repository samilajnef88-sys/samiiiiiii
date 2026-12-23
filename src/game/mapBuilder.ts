import * as THREE from 'three';
import { getPropRotationY, isWallCell, tileToWorld, type MapGridDefinition } from './maps';
import { getPuzzleKindForLevel } from './puzzles';
import type { MapMaterialSet } from './textures';
import type { GraphicsQuality, PuzzleKind } from '../types/game';

export interface FlickerLightEntry {
  light?: THREE.PointLight;
  tubeMat: THREE.MeshStandardMaterial;
  baseIntensity: number;
  baseEmissive: number;
  phase: number;
  speed: number;
  flickerChance: number;
}

export interface KeyPickupVisual {
  id: string;
  x: number;
  z: number;
  collected: boolean;
  group: THREE.Group;
  orbMesh: THREE.Mesh;
}

export interface BreakerSwitchVisual {
  id: string;
  x: number;
  z: number;
  flipped: boolean;
  group: THREE.Group;
  leverMesh: THREE.Mesh;
  lampMat: THREE.MeshStandardMaterial;
  beamMat: THREE.MeshBasicMaterial;
}

export interface BonusTapeVisual {
  x: number;
  z: number;
  collected: boolean;
  group: THREE.Group;
  tapeMesh: THREE.Mesh;
}

export interface EscapeDoorVisual {
  x: number;
  z: number;
  unlocked: boolean;
  group: THREE.Group;
  panelMat: THREE.MeshStandardMaterial;
  signMat: THREE.MeshStandardMaterial;
  light: THREE.PointLight | null;
}

export interface PuzzleTerminalVisual {
  id: string;
  kind: PuzzleKind;
  x: number;
  z: number;
  solved: boolean;
  group: THREE.Group;
  screenMat: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight | null;
}

export interface BuiltMapScene {
  group: THREE.Group;
  flickerLights: FlickerLightEntry[];
  dustPoints: THREE.Points;
  keyPickups: KeyPickupVisual[];
  breakerSwitches: BreakerSwitchVisual[];
  puzzleTerminals: PuzzleTerminalVisual[];
  bonusTape: BonusTapeVisual | null;
  escapeDoor: EscapeDoorVisual;
  dispose: () => void;
}

function buildCompositeProp(
  mapId: MapGridDefinition['meta']['id'],
  mats: MapMaterialSet,
  tileSize: number,
  seed: number,
): THREE.Group {
  const g = new THREE.Group();
  const s = Math.sin(seed * 12.9898) * 43758.5453;
  const rnd = s - Math.floor(s);

  if (mapId === 'backrooms') {
    // Liminal Level 0 carpeted office partition pillar with yellow wallpaper and recessed outlet panel
    const h = 3.9;
    const w = tileSize * 0.56;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.2, w + 0.14), mats.trim);
    plinth.position.y = 0.1;
    g.add(plinth);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.2, w), mats.propPrimary);
    body.position.y = h / 2 + 0.1;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.16, w + 0.1), mats.trim);
    top.position.y = h - 0.08;
    g.add(top);
    const outlet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.06), mats.propSecondary);
    outlet.position.set(0, 0.65, w * 0.5 + 0.02);
    g.add(outlet);
  } else if (mapId === 'poolrooms') {
    // Dreamcore white tiled pool pillar with turquoise base plinth & skylight collar
    const h = 5.2;
    const w = tileSize * 0.38;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.38, 0.32, w + 0.38), mats.propSecondary);
    base.position.y = 0.16;
    g.add(base);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.48, w * 0.52, h - 0.6, 16), mats.propPrimary);
    shaft.position.y = h / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    g.add(shaft);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.46, 0.36, w + 0.46), mats.trim);
    collar.position.y = h - 0.18;
    g.add(collar);
  } else if (mapId === 'cloudcore') {
    // Surreal Dreamcore checkered atrium pedestal with pink/lavender floating arch ring
    const base = new THREE.Mesh(new THREE.BoxGeometry(tileSize * 0.58, 0.45, tileSize * 0.58), mats.trim);
    base.position.y = 0.225;
    g.add(base);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 2.8, 12), mats.propPrimary);
    pillar.position.y = 1.85;
    g.add(pillar);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.12, 10, 24), mats.propSecondary);
    ring.position.y = 3.85;
    ring.rotation.y = rnd * Math.PI;
    g.add(ring);
  } else if (mapId === 'school') {
    const w = tileSize * 0.62;
    const h = 2.15;
    const d = tileSize * 0.34;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), mats.trim);
    plinth.position.y = 0.07;
    g.add(plinth);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.18, d * 0.94), mats.propPrimary);
    body.position.y = 0.14 + (h - 0.18) / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.09, d + 0.06), mats.trim);
    cap.position.y = h + 0.01;
    g.add(cap);
    for (let i = -1; i <= 1; i++) {
      const doorX = i * (w / 3);
      for (const side of [-1, 1]) {
        const door = new THREE.Mesh(new THREE.BoxGeometry(w / 3 - 0.06, h - 0.34, 0.04), mats.metal);
        door.position.set(doorX, h * 0.52, side * (d * 0.48));
        g.add(door);
        const vent = new THREE.Mesh(new THREE.BoxGeometry(w / 3 - 0.18, 0.22, 0.05), mats.trim);
        vent.position.set(doorX, h - 0.36, side * (d * 0.49));
        g.add(vent);
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.06), mats.propSecondary);
        handle.position.set(doorX + 0.18, 1.08, side * (d * 0.51));
        g.add(handle);
      }
    }
    g.rotation.y = getPropRotationY(mapId, seed);
  } else if (mapId === 'supermarket') {
    const w = tileSize * 0.68;
    const h = 2.65;
    const d = tileSize * 0.56;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), mats.trim);
    base.position.y = 0.12;
    g.add(base);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.2, 0.12), mats.propPrimary);
    spine.position.y = h / 2 + 0.1;
    spine.castShadow = true;
    g.add(spine);
    for (let t = 0; t < 4; t++) {
      const shelfY = 0.42 + t * 0.56;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), mats.metal);
      shelf.position.y = shelfY;
      g.add(shelf);
      for (let b = -1; b <= 1; b++) {
        if ((t + b + Math.floor(rnd * 5)) % 3 === 0) continue;
        const bw = 0.32 + ((b + t) % 2) * 0.16;
        const bh = 0.24 + ((t + Math.floor(rnd * 3)) % 2) * 0.12;
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, d * 0.72),
          b % 2 === 0 ? mats.propSecondary : mats.propPrimary,
        );
        box.position.set(b * (w * 0.28), shelfY + 0.03 + bh / 2, (rnd - 0.5) * 0.1);
        g.add(box);
      }
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.14, d + 0.04), mats.propSecondary);
    header.position.y = h + 0.05;
    g.add(header);
  } else if (mapId === 'parking') {
    const h = 4.0;
    const sWidth = tileSize * 0.38;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(sWidth + 0.28, 0.28, sWidth + 0.28), mats.trim);
    plinth.position.y = 0.14;
    g.add(plinth);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(sWidth, h - 0.56, sWidth), mats.propPrimary);
    shaft.position.y = h / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    g.add(shaft);
    const hazardBand = new THREE.Mesh(new THREE.BoxGeometry(sWidth + 0.05, 0.62, sWidth + 0.05), mats.hazard);
    hazardBand.position.y = 1.05;
    g.add(hazardBand);
    const capital = new THREE.Mesh(new THREE.BoxGeometry(sWidth + 0.42, 0.32, sWidth + 0.42), mats.trim);
    capital.position.y = h - 0.16;
    g.add(capital);
  } else if (mapId === 'hospital') {
    const w = tileSize * 0.58;
    const d = tileSize * 0.42;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), mats.metal);
    frame.position.y = 0.72;
    g.add(frame);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.16, d - 0.08), mats.propPrimary);
    mattress.position.y = 0.84;
    mattress.castShadow = true;
    g.add(mattress);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, d - 0.24), mats.propSecondary);
    pillow.position.set(-w * 0.32, 0.96, 0);
    g.add(pillow);
    for (const lx of [-1, 1]) {
      for (const lz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 8), mats.metal);
        leg.position.set(lx * (w * 0.4), 0.35, lz * (d * 0.36));
        g.add(leg);
      }
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.04, 0.04), mats.metal);
    rail.position.set(0, 1.08, d * 0.44);
    g.add(rail);
    const ivPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.9, 8), mats.metal);
    ivPole.position.set(w * 0.44, 0.95, -d * 0.36);
    g.add(ivPole);
    g.rotation.y = getPropRotationY(mapId, seed);
  } else if (mapId === 'arcade') {
    // Glowing 90s upright arcade cabinet cluster
    const cabW = 0.85;
    const cabH = 2.05;
    const cabD = 0.72;
    for (const side of [-0.52, 0.52]) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(cabW, cabH, cabD), mats.propPrimary);
      body.position.set(side, cabH / 2, 0);
      body.castShadow = true;
      g.add(body);
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(cabW * 0.76, 0.52, 0.08),
        side < 0 ? mats.emissiveTube : mats.propSecondary,
      );
      screen.position.set(side, 1.32, cabD * 0.49);
      g.add(screen);
      const marquee = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.88, 0.22, 0.1), mats.propSecondary);
      marquee.position.set(side, cabH - 0.16, cabD * 0.48);
      g.add(marquee);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.96, 0.14, 0.3), mats.trim);
      deck.position.set(side, 0.95, cabD * 0.58);
      g.add(deck);
    }
    g.rotation.y = getPropRotationY(mapId, seed);
  } else if (mapId === 'subway') {
    // Steel I-beam station column with yellow hazard base & transit stripe
    const h = 4.4;
    const w = tileSize * 0.34;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.32, w + 0.34), mats.hazard);
    plinth.position.y = 0.16;
    g.add(plinth);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.32, w), mats.propPrimary);
    shaft.position.y = h / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    g.add(shaft);
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.24, w + 0.08), mats.propSecondary);
    band.position.y = 1.9;
    g.add(band);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.42, 0.28, w + 0.42), mats.trim);
    cap.position.y = h - 0.14;
    g.add(cap);
  } else if (mapId === 'library') {
    // Tall walnut oak bookshelf filled with layered colorful book spines
    const w = tileSize * 0.64;
    const h = 2.95;
    const d = 0.62;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.propPrimary);
    frame.position.y = h / 2;
    frame.castShadow = true;
    frame.receiveShadow = true;
    g.add(frame);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.16, d + 0.12), mats.trim);
    crown.position.y = h;
    g.add(crown);
    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const sy = 0.55 + sIdx * 0.62;
      for (const side of [-1, 1]) {
        const books = new THREE.Mesh(
          new THREE.BoxGeometry(w * 0.84, 0.36, 0.12),
          sIdx % 2 === 0 ? mats.propSecondary : mats.metal,
        );
        books.position.set(0, sy, side * (d * 0.48));
        g.add(books);
      }
    }
    g.rotation.y = getPropRotationY(mapId, seed);
  } else if (mapId === 'bunker') {
    // Industrial server rack cabinet with glowing cyan diagnostic bars
    const w = 1.05;
    const h = 2.55;
    const d = 0.92;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.18, d + 0.16), mats.trim);
    plinth.position.y = 0.09;
    g.add(plinth);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.propPrimary);
    rack.position.y = 0.18 + h / 2;
    rack.castShadow = true;
    g.add(rack);
    for (let r = 0; r < 5; r++) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.08, 0.06), mats.emissiveTube);
      led.position.set(0, 0.65 + r * 0.42, d * 0.51);
      g.add(led);
    }
    g.rotation.y = getPropRotationY(mapId, seed);
  } else {
    const h = 5.0;
    const w = tileSize * 0.62;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.26, 0.3, w + 0.26), mats.trim);
    plinth.position.y = 0.15;
    g.add(plinth);
    const monolith = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.3, w), mats.propPrimary);
    monolith.position.y = 0.15 + h / 2;
    monolith.castShadow = true;
    g.add(monolith);
    for (const cy of [1.2, 2.7, 4.1]) {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.12, w + 0.08), mats.metal);
      collar.position.y = cy;
      g.add(collar);
    }
  }

  return g;
}

export function buildMapScene(
  grid: MapGridDefinition,
  mats: MapMaterialSet,
  isSoftwareGl: boolean,
  graphicsQuality: GraphicsQuality,
): BuiltMapScene {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const flickerLights: FlickerLightEntry[] = [];
  const extraMaterials: THREE.Material[] = [];

  const ts = grid.meta.tileSize;
  const ch = grid.meta.ceilingHeight;
  const worldW = grid.width * ts;
  const worldH = grid.height * ts;

  if (mats.floor.map) {
    mats.floor.map.repeat.set(grid.width, grid.height);
    if (mats.floor.bumpMap) mats.floor.bumpMap.repeat.set(grid.width, grid.height);
  }
  if (mats.ceiling.map) {
    mats.ceiling.map.repeat.set(grid.width, grid.height);
  }

  const floorGeo = new THREE.PlaneGeometry(worldW, worldH);
  geometries.push(floorGeo);
  const floorMesh = new THREE.Mesh(floorGeo, mats.floor);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  const ceilGeo = new THREE.PlaneGeometry(worldW, worldH);
  geometries.push(ceilGeo);
  const ceilMesh = new THREE.Mesh(ceilGeo, mats.ceiling);
  ceilMesh.rotation.x = Math.PI / 2;
  ceilMesh.position.y = ch;
  group.add(ceilMesh);

  const wallCoords: Array<{ x: number; z: number }> = [];
  for (let row = 0; row < grid.height; row++) {
    for (let col = 0; col < grid.width; col++) {
      if (isWallCell(grid, col, row)) {
        wallCoords.push(tileToWorld(grid, col, row));
      }
    }
  }

  const dummy = new THREE.Object3D();
  const wallGeo = new THREE.BoxGeometry(ts, ch, ts);
  const baseGeo = new THREE.BoxGeometry(ts + 0.08, 0.22, ts + 0.08);
  const crownGeo = new THREE.BoxGeometry(ts + 0.08, 0.24, ts + 0.08);
  geometries.push(wallGeo, baseGeo, crownGeo);

  const wallInst = new THREE.InstancedMesh(wallGeo, mats.wall, wallCoords.length);
  wallInst.castShadow = !isSoftwareGl && graphicsQuality !== 'low';
  wallInst.receiveShadow = true;
  const baseInst = new THREE.InstancedMesh(baseGeo, mats.trim, wallCoords.length);
  const crownInst = new THREE.InstancedMesh(crownGeo, mats.trim, wallCoords.length);

  for (let i = 0; i < wallCoords.length; i++) {
    const wc = wallCoords[i];
    dummy.position.set(wc.x, ch / 2, wc.z);
    dummy.updateMatrix();
    wallInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(wc.x, 0.11, wc.z);
    dummy.updateMatrix();
    baseInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(wc.x, ch - 0.12, wc.z);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);
  }
  wallInst.instanceMatrix.needsUpdate = true;
  baseInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  wallInst.computeBoundingSphere();
  baseInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  group.add(wallInst, baseInst, crownInst);

  for (let i = 0; i < grid.propTiles.length; i++) {
    const pt = grid.propTiles[i];
    const { x, z } = tileToWorld(grid, pt.col, pt.row);
    const prop = buildCompositeProp(grid.meta.id, mats, ts, i + 17);
    prop.position.set(x, 0, z);
    group.add(prop);
  }

  // Quality-scaled ceiling light budget
  const maxActiveLights =
    graphicsQuality === 'low'
      ? isSoftwareGl ? 2 : 3
      : graphicsQuality === 'high'
        ? isSoftwareGl ? 4 : 8
        : isSoftwareGl ? 3 : 5;

  const housingGeo = new THREE.BoxGeometry(1.75, 0.12, 0.44);
  const tubeGeo = new THREE.BoxGeometry(1.55, 0.05, 0.18);
  geometries.push(housingGeo, tubeGeo);
  const step = Math.max(1, Math.floor(grid.lightTiles.length / Math.max(1, maxActiveLights)));

  for (let i = 0; i < grid.lightTiles.length; i++) {
    const lt = grid.lightTiles[i];
    const { x, z } = tileToWorld(grid, lt.col, lt.row);
    const fixture = new THREE.Group();
    fixture.position.set(x, ch - 0.06, z);
    fixture.add(new THREE.Mesh(housingGeo, mats.trim));

    const hasPointLight = i % step === 0 && flickerLights.filter((f) => f.light).length < maxActiveLights;
    const tubeMat = hasPointLight ? mats.emissiveTube.clone() : mats.emissiveTube;
    if (hasPointLight) extraMaterials.push(tubeMat);
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    tube.position.y = -0.06;
    fixture.add(tube);
    if (i % 2 === 1) fixture.rotation.y = Math.PI / 2;
    group.add(fixture);

    if (hasPointLight) {
      const pLight = new THREE.PointLight(
        grid.meta.keyLightHex,
        grid.meta.id === 'poolrooms' ? 30 : grid.meta.id === 'backrooms' ? 24 : 20,
        grid.meta.id === 'poolrooms' ? 30 : 24,
        1.4,
      );
      pLight.position.set(x, ch - 0.45, z);
      group.add(pLight);

      flickerLights.push({
        light: pLight,
        tubeMat,
        baseIntensity: pLight.intensity,
        baseEmissive: tubeMat.emissiveIntensity,
        phase: i * 1.7,
        speed: grid.meta.id === 'poolrooms' ? 0.6 : 1.5 + (i % 4) * 1.1,
        flickerChance: grid.meta.id === 'poolrooms' ? 0 : 0.05,
      });
    }
  }

  // ---- Build Collectible Keys / Fuses / Relics ----
  const keyPickups: KeyPickupVisual[] = [];
  const keyRingGeo = new THREE.TorusGeometry(0.28, 0.06, 10, 20);
  const keyCoreGeo = new THREE.OctahedronGeometry(0.2, 0);
  const keyBeamGeo = new THREE.CylinderGeometry(0.06, 0.22, 3.2, 12, 1, true);
  const keyFloorRingGeo = new THREE.RingGeometry(0.42, 0.54, 24);
  geometries.push(keyRingGeo, keyCoreGeo, keyBeamGeo, keyFloorRingGeo);

  const keyMat = new THREE.MeshStandardMaterial({
    color: 0xffe066,
    emissive: 0xf5b82e,
    emissiveIntensity: 1.8,
    roughness: 0.2,
    metalness: 0.85,
  });
  const keyBeamMat = new THREE.MeshBasicMaterial({
    color: 0xffdf6b,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  extraMaterials.push(keyMat, keyBeamMat);

  for (let i = 0; i < grid.keyTiles.length; i++) {
    const kt = grid.keyTiles[i];
    const { x, z } = tileToWorld(grid, kt.col, kt.row);
    const kg = new THREE.Group();
    kg.position.set(x, 0, z);

    const orbGroup = new THREE.Mesh(keyCoreGeo, keyMat);
    orbGroup.position.y = 1.25;
    const ring = new THREE.Mesh(keyRingGeo, keyMat);
    orbGroup.add(ring);
    kg.add(orbGroup);

    const beam = new THREE.Mesh(keyBeamGeo, keyBeamMat);
    beam.position.y = 1.6;
    kg.add(beam);

    const floorRing = new THREE.Mesh(keyFloorRingGeo, keyBeamMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.04;
    kg.add(floorRing);

    group.add(kg);
    keyPickups.push({
      id: `key-${i}`,
      x,
      z,
      collected: false,
      group: kg,
      orbMesh: orbGroup,
    });
  }

  // ---- Build Power Breaker Switch Consoles (S) ----
  const breakerSwitches: BreakerSwitchVisual[] = [];
  const brkBaseGeo = new THREE.BoxGeometry(0.95, 2.15, 0.56);
  const brkLeverGeo = new THREE.BoxGeometry(0.14, 0.56, 0.12);
  const brkLampGeo = new THREE.BoxGeometry(0.56, 0.22, 0.08);
  const brkRingGeo = new THREE.RingGeometry(0.58, 0.72, 24);
  geometries.push(brkBaseGeo, brkLeverGeo, brkLampGeo, brkRingGeo);

  for (let i = 0; i < grid.breakerTiles.length; i++) {
    const bt = grid.breakerTiles[i];
    const { x, z } = tileToWorld(grid, bt.col, bt.row);
    const bg = new THREE.Group();
    bg.position.set(x, 0, z);

    const box = new THREE.Mesh(brkBaseGeo, mats.metal);
    box.position.y = 1.075;
    bg.add(box);

    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xff7043,
      emissive: 0xff5722,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xff7043,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    extraMaterials.push(lampMat, beamMat);

    const lamp = new THREE.Mesh(brkLampGeo, lampMat);
    lamp.position.set(0, 1.85, 0.29);
    bg.add(lamp);

    const lever = new THREE.Mesh(brkLeverGeo, mats.hazard);
    lever.position.set(0, 1.25, 0.36);
    lever.rotation.x = 0.55;
    bg.add(lever);

    const floorRing = new THREE.Mesh(brkRingGeo, beamMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.04;
    bg.add(floorRing);

    group.add(bg);
    breakerSwitches.push({
      id: `breaker-${i}`,
      x,
      z,
      flipped: false,
      group: bg,
      leverMesh: lever,
      lampMat,
      beamMat,
    });
  }

  // ---- Build Interactive 3D Puzzle Terminals (X) ----
  const puzzleTerminals: PuzzleTerminalVisual[] = [];
  const puzBaseGeo = new THREE.BoxGeometry(1.1, 1.05, 0.72);
  const puzScreenGeo = new THREE.BoxGeometry(0.92, 0.68, 0.14);
  const puzHaloGeo = new THREE.TorusGeometry(0.36, 0.045, 8, 24);
  const puzRingGeo = new THREE.RingGeometry(0.85, 1.02, 28);
  geometries.push(puzBaseGeo, puzScreenGeo, puzHaloGeo, puzRingGeo);

  for (let i = 0; i < grid.puzzleTiles.length; i++) {
    const pt = grid.puzzleTiles[i];
    const { x, z } = tileToWorld(grid, pt.col, pt.row);
    const kind = getPuzzleKindForLevel(grid.meta.levelNumber + i);
    const pg = new THREE.Group();
    pg.position.set(x, 0, z);

    const pedestal = new THREE.Mesh(puzBaseGeo, mats.metal);
    pedestal.position.y = 0.525;
    pg.add(pedestal);

    const screenMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xea580c,
      emissiveIntensity: 2.1,
      roughness: 0.18,
      metalness: 0.3,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfdba74,
      transparent: true,
      opacity: 0.85,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    extraMaterials.push(screenMat, haloMat, beamMat);

    const monitor = new THREE.Mesh(puzScreenGeo, screenMat);
    monitor.position.set(0, 1.38, 0);
    monitor.rotation.x = -0.32;
    pg.add(monitor);

    const haloMesh = new THREE.Mesh(puzHaloGeo, haloMat);
    haloMesh.position.set(0, 2.25, 0);
    pg.add(haloMesh);

    const floorRing = new THREE.Mesh(puzRingGeo, beamMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.04;
    pg.add(floorRing);

    let pLight: THREE.PointLight | null = null;
    if (graphicsQuality !== 'low') {
      pLight = new THREE.PointLight(0xfb923c, 16, 14, 1.6);
      pLight.position.set(0, 1.9, 0.2);
      pg.add(pLight);
    }

    group.add(pg);
    puzzleTerminals.push({
      id: `puzzle-${i}`,
      kind,
      x,
      z,
      solved: false,
      group: pg,
      screenMat,
      haloMesh,
      haloMat,
      beamMat,
      light: pLight,
    });
  }

  // ---- Build Optional Bonus VHS Signal Tape (T) ----
  let bonusTape: BonusTapeVisual | null = null;
  if (grid.tapeTile) {
    const tp = tileToWorld(grid, grid.tapeTile.col, grid.tapeTile.row);
    const tg = new THREE.Group();
    tg.position.set(tp.x, 0, tp.z);

    const tapeGeo = new THREE.BoxGeometry(0.68, 0.4, 0.16);
    const tapeBeamGeo = new THREE.CylinderGeometry(0.05, 0.18, 2.8, 12, 1, true);
    geometries.push(tapeGeo, tapeBeamGeo);

    const tapeMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xc026d3,
      emissiveIntensity: 2.0,
      roughness: 0.22,
      metalness: 0.5,
    });
    const tapeBeamMat = new THREE.MeshBasicMaterial({
      color: 0xd946ef,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    extraMaterials.push(tapeMat, tapeBeamMat);

    const tapeMesh = new THREE.Mesh(tapeGeo, tapeMat);
    tapeMesh.position.y = 1.25;
    tg.add(tapeMesh);

    const tBeam = new THREE.Mesh(tapeBeamGeo, tapeBeamMat);
    tBeam.position.y = 1.4;
    tg.add(tBeam);

    group.add(tg);
    bonusTape = {
      x: tp.x,
      z: tp.z,
      collected: false,
      group: tg,
      tapeMesh,
    };
  }

  // ---- Build 3D Escape Door Exit Portal ----
  const doorPos = tileToWorld(grid, grid.doorTile.col, grid.doorTile.row);
  const doorGroup = new THREE.Group();
  doorGroup.position.set(doorPos.x, 0, doorPos.z);

  const frameGeo = new THREE.BoxGeometry(2.35, 3.1, 0.42);
  const panelGeo = new THREE.BoxGeometry(1.88, 2.72, 0.48);
  const signGeo = new THREE.BoxGeometry(1.4, 0.38, 0.56);
  const doorPadGeo = new THREE.CircleGeometry(1.45, 24);
  geometries.push(frameGeo, panelGeo, signGeo, doorPadGeo);

  const doorPanelMat = new THREE.MeshStandardMaterial({
    color: 0x3b1518,
    emissive: 0x8f1a22,
    emissiveIntensity: 0.75,
    roughness: 0.35,
    metalness: 0.65,
  });
  const doorSignMat = new THREE.MeshStandardMaterial({
    color: 0xff3b3b,
    emissive: 0xd92632,
    emissiveIntensity: 2.2,
    roughness: 0.25,
    metalness: 0.1,
  });
  const padMat = new THREE.MeshBasicMaterial({
    color: 0xd92632,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  extraMaterials.push(doorPanelMat, doorSignMat, padMat);

  const frame = new THREE.Mesh(frameGeo, mats.metal);
  frame.position.y = 1.55;
  doorGroup.add(frame);

  const panel = new THREE.Mesh(panelGeo, doorPanelMat);
  panel.position.y = 1.42;
  doorGroup.add(panel);

  const sign = new THREE.Mesh(signGeo, doorSignMat);
  sign.position.y = 3.22;
  doorGroup.add(sign);

  const pad = new THREE.Mesh(doorPadGeo, padMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.03;
  doorGroup.add(pad);

  let doorLight: THREE.PointLight | null = null;
  if (graphicsQuality !== 'low') {
    doorLight = new THREE.PointLight(0xd92632, 18, 16, 1.5);
    doorLight.position.set(0, 2.2, 0.8);
    doorGroup.add(doorLight);
  }
  group.add(doorGroup);

  const escapeDoor: EscapeDoorVisual = {
    x: doorPos.x,
    z: doorPos.z,
    unlocked: false,
    group: doorGroup,
    panelMat: doorPanelMat,
    signMat: doorSignMat,
    light: doorLight,
  };

  // Quality-scaled ambient floating dust motes
  const dustCount = graphicsQuality === 'low' ? 80 : graphicsQuality === 'high' ? 360 : 200;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * worldW * 0.85;
    dustPositions[i * 3 + 1] = 0.4 + Math.random() * (ch - 0.6);
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * worldH * 0.85;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  geometries.push(dustGeo);

  const dustMat = new THREE.PointsMaterial({
    color: grid.meta.keyLightHex,
    size: graphicsQuality === 'high' ? 0.1 : 0.085,
    transparent: true,
    opacity: grid.meta.id === 'poolrooms' ? 0.25 : 0.36,
    depthWrite: false,
  });
  extraMaterials.push(dustMat);
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  group.add(dustPoints);

  return {
    group,
    flickerLights,
    dustPoints,
    keyPickups,
    breakerSwitches,
    puzzleTerminals,
    bonusTape,
    escapeDoor,
    dispose: () => {
      for (const geo of geometries) geo.dispose();
      for (const m of extraMaterials) m.dispose();
    },
  };
}
