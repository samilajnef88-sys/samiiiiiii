import * as THREE from 'three';
import type { WeaponId } from '../types/game';

/**
 * Procedural 3D PBR first-person weapon viewmodels mounted to the camera.
 * Features crisp metallic slides/barrels, polymer grips, tactical rails,
 * glowing fiber-optic reflex sights, moving recoil slide/pump nodes,
 * and layered muzzle flash meshes.
 */

export interface WeaponViewModel {
  id: WeaponId;
  root: THREE.Group;
  movingPart: THREE.Object3D; // slide / pump / bolt
  movingRestZ: number;
  muzzlePoint: THREE.Object3D;
  muzzleFlashGroup: THREE.Group;
  muzzleFlashLight: THREE.PointLight;
  hipPos: THREE.Vector3;
  adsPos: THREE.Vector3;
  hipRot: THREE.Euler;
  adsRot: THREE.Euler;
  dispose: () => void;
}

export function buildWeaponViewModel(id: WeaponId): WeaponViewModel {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const gunMetal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a2f38,
      roughness: 0.34,
      metalness: 0.85,
    }),
  );
  const darkSteel = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x171a20,
      roughness: 0.42,
      metalness: 0.78,
    }),
  );
  const chrome = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9aa4b2,
      roughness: 0.22,
      metalness: 0.92,
    }),
  );
  const polymer = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c1e22,
      roughness: 0.78,
      metalness: 0.12,
    }),
  );
  const woodStock = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c3721,
      roughness: 0.65,
      metalness: 0.06,
    }),
  );
  const redDotMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: id === 'smg' ? 0x38e8ff : id === 'shotgun' ? 0xff7043 : 0xff3b47,
    }),
  );
  const glassMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: id === 'smg' ? 0x38e8ff : 0xffffff,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  const movingGroup = new THREE.Group();
  let movingRestZ = 0;
  const muzzlePoint = new THREE.Object3D();
  let hipPos = new THREE.Vector3(0.24, -0.22, -0.44);
  let adsPos = new THREE.Vector3(0, -0.105, -0.34);
  const hipRot = new THREE.Euler(0.015, -0.025, 0);
  const adsRot = new THREE.Euler(0, 0, 0);

  if (id === 'pistol') {
    // Frame & grip
    const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.13, 0.06)), polymer);
    grip.position.set(0, -0.055, 0.065);
    grip.rotation.x = 0.22;
    root.add(grip);

    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.046, 0.042, 0.24)), darkSteel);
    frame.position.set(0, 0.01, -0.02);
    root.add(frame);

    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.022, 0.1)), darkSteel);
    rail.position.set(0, -0.014, -0.09);
    root.add(rail);

    const laserModule = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.024, 0.065)), gunMetal);
    laserModule.position.set(0, -0.032, -0.1);
    root.add(laserModule);

    // Reciprocating Slide (moving part) with metallic ejection port accent
    const slide = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.048, 0.046, 0.245)), gunMetal);
    slide.position.set(0, 0.044, -0.022);
    movingGroup.add(slide);
    const ejectionPort = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.022, 0.068)), chrome);
    ejectionPort.position.set(0.002, 0.048, -0.015);
    movingGroup.add(ejectionPort);

    const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.27, 10)), chrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.046, -0.04);
    root.add(barrel);

    // Open hollow reflex mini-sight housing + glowing red dot
    const sightBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.042, 0.008, 0.028)), darkSteel);
    sightBase.position.set(0, 0.07, 0.052);
    movingGroup.add(sightBase);
    for (const side of [-0.019, 0.019]) {
      const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.005, 0.028, 0.014)), darkSteel);
      pillar.position.set(side, 0.086, 0.05);
      movingGroup.add(pillar);
    }
    const sightTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.043, 0.005, 0.014)), darkSteel);
    sightTop.position.set(0, 0.101, 0.05);
    movingGroup.add(sightTop);
    const lens = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.033, 0.024)), glassMat);
    lens.position.set(0, 0.086, 0.05);
    movingGroup.add(lens);
    const dot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0036, 8, 8)), redDotMat);
    dot.position.set(0, 0.086, 0.049);
    movingGroup.add(dot);

    // Front iron post
    const frontPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.006, 0.016, 0.012)), redDotMat);
    frontPost.position.set(0, 0.072, -0.135);
    movingGroup.add(frontPost);

    movingRestZ = 0;
    root.add(movingGroup);
    muzzlePoint.position.set(0, 0.046, -0.2);
    hipPos = new THREE.Vector3(0.24, -0.2, -0.44);
    adsPos = new THREE.Vector3(0, -0.086, -0.32);
  } else if (id === 'shotgun') {
    // Heavy M870 receiver
    const receiver = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.088, 0.3)), gunMetal);
    receiver.position.set(0, 0.01, 0.02);
    root.add(receiver);

    // Buttstock hint / grip
    const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.058, 0.14, 0.085)), woodStock);
    grip.position.set(0, -0.06, 0.19);
    grip.rotation.x = 0.42;
    root.add(grip);

    // Long heavy barrel + magazine tube underneath
    const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.62, 12)), darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.038, -0.34);
    root.add(barrel);

    const heatShield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.054, 0.02, 0.44)), chrome);
    heatShield.position.set(0, 0.058, -0.28);
    root.add(heatShield);

    const magTube = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.017, 0.017, 0.52, 10)), gunMetal);
    magTube.rotation.x = Math.PI / 2;
    magTube.position.set(0, -0.008, -0.29);
    root.add(magTube);

    // Ribbed Pump Forend (moving part that racks back!)
    const pump = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.22, 10)), woodStock);
    pump.rotation.x = Math.PI / 2;
    pump.position.set(0, -0.01, -0.28);
    movingGroup.add(pump);
    for (let r = -2; r <= 2; r++) {
      const rib = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.035, 0.004, 6, 12)), darkSteel);
      rib.position.set(0, -0.01, -0.28 + r * 0.036);
      movingGroup.add(rib);
    }
    movingRestZ = 0;
    root.add(movingGroup);

    // Ghost-ring sight + glowing orange bead
    const rearRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.018, 0.004, 6, 12)), darkSteel);
    rearRing.position.set(0, 0.075, 0.08);
    root.add(rearRing);
    const bead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.006, 8, 8)), redDotMat);
    bead.position.set(0, 0.072, -0.62);
    root.add(bead);

    muzzlePoint.position.set(0, 0.038, -0.67);
    hipPos = new THREE.Vector3(0.26, -0.23, -0.5);
    adsPos = new THREE.Vector3(0, -0.074, -0.36);
  } else {
    // MPX-K Tactical SMG
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.064, 0.095, 0.34)), gunMetal);
    body.position.set(0, 0.015, 0.0);
    root.add(body);

    const shroud = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.058, 0.076, 0.22)), darkSteel);
    shroud.position.set(0, 0.015, -0.25);
    root.add(shroud);

    const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 10)), chrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.34);
    root.add(barrel);

    const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.14, 0.06)), polymer);
    grip.position.set(0, -0.08, 0.08);
    grip.rotation.x = 0.24;
    root.add(grip);

    // Curved box magazine
    const mag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.034, 0.19, 0.058)), darkSteel);
    mag.position.set(0, -0.105, -0.09);
    mag.rotation.x = -0.1;
    root.add(mag);

    // Top Picatinny Rail
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.034, 0.012, 0.38)), darkSteel);
    rail.position.set(0, 0.068, -0.06);
    root.add(rail);

    // Side Bolt Charging Handle (moving part)
    const bolt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.024, 0.075)), chrome);
    bolt.position.set(0.01, 0.042, 0.02);
    movingGroup.add(bolt);
    movingRestZ = 0;
    root.add(movingGroup);

    // Holographic Sight Box with glowing cyan reticle dot
    const holoBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.052, 0.018, 0.09)), darkSteel);
    holoBase.position.set(0, 0.082, 0.03);
    root.add(holoBase);
    for (const side of [-0.025, 0.025]) {
      const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.006, 0.046, 0.078)), darkSteel);
      pillar.position.set(side, 0.11, 0.03);
      root.add(pillar);
    }
    const holoTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.056, 0.006, 0.078)), darkSteel);
    holoTop.position.set(0, 0.135, 0.03);
    root.add(holoTop);
    const holoGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.044, 0.042)), glassMat);
    holoGlass.position.set(0, 0.11, 0.028);
    root.add(holoGlass);
    const holoDot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0045, 8, 8)), redDotMat);
    holoDot.position.set(0, 0.11, 0.026);
    root.add(holoDot);

    muzzlePoint.position.set(0, 0.02, -0.49);
    hipPos = new THREE.Vector3(0.24, -0.23, -0.46);
    adsPos = new THREE.Vector3(0, -0.11, -0.32);
  }

  root.add(muzzlePoint);

  // Layered bright 3D muzzle flash star + point light
  const muzzleFlashGroup = new THREE.Group();
  const flashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: id === 'smg' ? 0xc2f6ff : 0xffe699,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const flashCoreGeo = trackGeo(new THREE.PlaneGeometry(id === 'shotgun' ? 0.34 : 0.22, id === 'shotgun' ? 0.34 : 0.22));
  const f1 = new THREE.Mesh(flashCoreGeo, flashMat);
  const f2 = new THREE.Mesh(flashCoreGeo, flashMat);
  f2.rotation.z = Math.PI / 4;
  const flashCone = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(id === 'shotgun' ? 0.095 : 0.055, id === 'shotgun' ? 0.34 : 0.24, 6)),
    flashMat,
  );
  flashCone.rotation.x = -Math.PI / 2;
  flashCone.position.z = -0.12;
  muzzleFlashGroup.add(f1, f2, flashCone);
  muzzleFlashGroup.visible = false;
  muzzlePoint.add(muzzleFlashGroup);

  const muzzleFlashLight = new THREE.PointLight(0xffd27a, 0, id === 'shotgun' ? 16 : 11, 1.8);
  muzzlePoint.add(muzzleFlashLight);

  root.position.copy(hipPos);
  root.rotation.copy(hipRot);

  return {
    id,
    root,
    movingPart: movingGroup,
    movingRestZ,
    muzzlePoint,
    muzzleFlashGroup,
    muzzleFlashLight,
    hipPos,
    adsPos,
    hipRot,
    adsRot,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
