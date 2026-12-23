import type { DifficultyLevel, EnemyArchetype, WeaponId } from '../types/game';

/**
 * Pure, unit-testable definitions for Shooter Mode weapons, monster durability,
 * damage falloff, critical headshot multipliers, and ADS spread calculation.
 */

export interface WeaponConfig {
  id: WeaponId;
  slot: 1 | 2 | 3;
  name: string;
  shortName: string;
  fireMode: 'semi' | 'pump' | 'auto';
  fireRateSec: number; // seconds between shots
  damage: number;      // per pellet/bullet
  pellets: number;     // 1 for pistol/smg, 8 for shotgun
  magSize: number;
  startingReserve: number;
  reloadSec: number;
  hipSpreadRad: number;
  adsSpreadRad: number;
  recoilPitch: number;
  recoilYaw: number;
  adsFovDelta: number; // negative degrees zoomed in
  range: number;
  knockback: number;
  ammoCrateGain: number;
  accentHex: string;
  tracerColor: number;
}

export const WEAPON_ORDER: WeaponId[] = ['pistol', 'shotgun', 'smg'];

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  pistol: {
    id: 'pistol',
    slot: 1,
    name: 'M9 Tactical',
    shortName: 'M9',
    fireMode: 'semi',
    fireRateSec: 0.19,
    damage: 36,
    pellets: 1,
    magSize: 12,
    startingReserve: 60,
    reloadSec: 1.15,
    hipSpreadRad: 0.018,
    adsSpreadRad: 0.003,
    recoilPitch: 0.028,
    recoilYaw: 0.008,
    adsFovDelta: -16,
    range: 72,
    knockback: 4.5,
    ammoCrateGain: 18,
    accentHex: '#f5c542',
    tracerColor: 0xffe484,
  },
  shotgun: {
    id: 'shotgun',
    slot: 2,
    name: 'M870 Trench',
    shortName: 'M870',
    fireMode: 'pump',
    fireRateSec: 0.72,
    damage: 18,
    pellets: 8,
    magSize: 6,
    startingReserve: 24,
    reloadSec: 1.85,
    hipSpreadRad: 0.088,
    adsSpreadRad: 0.052,
    recoilPitch: 0.085,
    recoilYaw: 0.024,
    adsFovDelta: -11,
    range: 34,
    knockback: 11.5,
    ammoCrateGain: 8,
    accentHex: '#ff7043',
    tracerColor: 0xffb36b,
  },
  smg: {
    id: 'smg',
    slot: 3,
    name: 'MPX-K SMG',
    shortName: 'MPX',
    fireMode: 'auto',
    fireRateSec: 0.088,
    damage: 23,
    pellets: 1,
    magSize: 28,
    startingReserve: 112,
    reloadSec: 1.45,
    hipSpreadRad: 0.036,
    adsSpreadRad: 0.011,
    recoilPitch: 0.018,
    recoilYaw: 0.012,
    adsFovDelta: -18,
    range: 56,
    knockback: 2.8,
    ammoCrateGain: 36,
    accentHex: '#38e8ff',
    tracerColor: 0x99f3ff,
  },
};

export interface WeaponAmmoState {
  mag: number;
  reserve: number;
}

export function createInitialAmmoMap(): Record<WeaponId, WeaponAmmoState> {
  return {
    pistol: { mag: WEAPONS.pistol.magSize, reserve: WEAPONS.pistol.startingReserve },
    shotgun: { mag: WEAPONS.shotgun.magSize, reserve: WEAPONS.shotgun.startingReserve },
    smg: { mag: WEAPONS.smg.magSize, reserve: WEAPONS.smg.startingReserve },
  };
}

export function applyReload(ammo: WeaponAmmoState, magSize: number): { reloaded: number; next: WeaponAmmoState } {
  const needed = Math.max(0, magSize - ammo.mag);
  const taken = Math.min(needed, Math.max(0, ammo.reserve));
  return {
    reloaded: taken,
    next: { mag: ammo.mag + taken, reserve: ammo.reserve - taken },
  };
}

export function computeEnemyMaxHp(difficulty: DifficultyLevel, archetype: EnemyArchetype): number {
  const diffScale = difficulty === 'easy' ? 0.78 : difficulty === 'nightmare' ? 1.38 : 1.0;
  const archScale = archetype === 'flanker' ? 0.85 : archetype === 'stalker' ? 1.0 : 1.25;
  return Math.round(100 * diffScale * archScale);
}

export function computeBulletDamage(
  weapon: WeaponConfig,
  distance: number,
  isHeadshot: boolean,
): number {
  // Generous close/mid power with smooth far falloff
  const falloffStart = weapon.range * 0.45;
  const falloff =
    distance <= falloffStart
      ? 1
      : Math.max(0.45, 1 - (distance - falloffStart) / (weapon.range * 0.85));
  const critMult = isHeadshot ? 1.75 : 1.0;
  return Math.round(weapon.damage * falloff * critMult);
}

export function computeDynamicCrosshairSpreadPx(
  weapon: WeaponConfig,
  isAiming: boolean,
  moveSpeed: number,
  recoilBloom: number,
): number {
  const base = isAiming ? 6 : weapon.id === 'shotgun' ? 24 : weapon.id === 'smg' ? 14 : 10;
  const moveAdd = isAiming ? Math.min(4, moveSpeed * 0.35) : Math.min(12, moveSpeed * 1.05);
  return Math.round(base + moveAdd + recoilBloom * 18);
}
