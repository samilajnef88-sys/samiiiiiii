import type { MapId, MapThemeMeta } from '../types/game';

/**
 * Tile legend for architectural grids:
 *  '#' = solid structural wall (full ceiling height)
 *  '.' = open floor corridor/room
 *  'P' = player spawn (open area facing clear corridor)
 *  'E' = enemy spawn node
 *  'L' = ceiling light / skylight fixture anchor
 *  'O' = composite prop / pillar obstacle
 *  'K' = collectible Key / Fuse / Relic needed to unlock the Escape Door
 *  'S' = Power Breaker Switch needed to restore power to the Escape Door
 *  'X' = Interactive Puzzle Terminal (Keypad / Circuit / Signal Lock)
 *  'T' = optional Bonus VHS Signal Tape relic
 *  'D' = Escape Door exit portal
 */
export interface MapGridDefinition {
  meta: MapThemeMeta;
  rows: string[];
  width: number;
  height: number;
  spawnTile: { col: number; row: number; yaw: number };
  enemySpawns: Array<{ col: number; row: number }>;
  lightTiles: Array<{ col: number; row: number }>;
  propTiles: Array<{ col: number; row: number }>;
  keyTiles: Array<{ col: number; row: number }>;
  breakerTiles: Array<{ col: number; row: number }>;
  puzzleTiles: Array<{ col: number; row: number }>;
  tapeTile: { col: number; row: number } | null;
  doorTile: { col: number; row: number };
}

export const MAP_THEMES: Record<MapId, MapThemeMeta> = {
  backrooms: {
    id: 'backrooms',
    levelNumber: 1,
    name: 'Backrooms — Level 0',
    shortName: 'Backrooms',
    collectionTag: 'Backrooms',
    subtitle: 'Endless damp mono-yellow wallpaper, soggy carpet, silent endless halls.',
    locationCode: 'Level 0',
    keyItemName: 'Exit Fuse',
    surface: 'carpet',
    fogHex: 0x3b3519,
    fogCss: '#3b3519',
    fogDensity: 0.026,
    ceilingHeight: 4.1,
    tileSize: 5.2,
    keyLightHex: 0xfff0a8,
    keyLightIntensity: 1.28,
    hemiSkyHex: 0xc2b26e,
    hemiGroundHex: 0x453d1c,
    hemiIntensity: 0.82,
    accentHex: '#e0c65a',
    flashlightIntensity: 62,
    flashlightColor: 0xfff6cf,
    ambientTone: 'backrooms',
    previewGradient: 'linear-gradient(135deg, #4e451d 0%, #24200c 58%, #635322 100%)',
  },
  poolrooms: {
    id: 'poolrooms',
    levelNumber: 2,
    name: 'Dreamcore — Poolrooms',
    shortName: 'Poolrooms',
    collectionTag: 'Dreamcore',
    subtitle: 'Sunlit white ceramic tile halls, shallow turquoise water, echoing arches.',
    locationCode: 'Dream-02',
    keyItemName: 'Brass Valve',
    surface: 'water_tile',
    fogHex: 0x7cb8bf,
    fogCss: '#7cb8bf',
    fogDensity: 0.019,
    ceilingHeight: 5.4,
    tileSize: 5.6,
    keyLightHex: 0xeaffff,
    keyLightIntensity: 1.48,
    hemiSkyHex: 0xc6f2f5,
    hemiGroundHex: 0x3c7d86,
    hemiIntensity: 0.98,
    accentHex: '#59cdd4',
    flashlightIntensity: 36,
    flashlightColor: 0xe8ffff,
    ambientTone: 'poolrooms',
    previewGradient: 'linear-gradient(135deg, #2b6e78 0%, #16404a 55%, #5aaeb8 100%)',
  },
  cloudcore: {
    id: 'cloudcore',
    levelNumber: 3,
    name: 'Dreamcore — Cloud Atrium',
    shortName: 'Cloud Atrium',
    collectionTag: 'Dreamcore',
    subtitle: 'Surreal twilight lavender mall atrium, checkerboard marble, dream rings.',
    locationCode: 'Dream-03',
    keyItemName: 'Prism Relic',
    surface: 'marble',
    fogHex: 0x332a47,
    fogCss: '#332a47',
    fogDensity: 0.022,
    ceilingHeight: 5.8,
    tileSize: 5.5,
    keyLightHex: 0xf7cfde,
    keyLightIntensity: 1.35,
    hemiSkyHex: 0xa799cf,
    hemiGroundHex: 0x2d243b,
    hemiIntensity: 0.9,
    accentHex: '#d989b5',
    flashlightIntensity: 54,
    flashlightColor: 0xffeef8,
    ambientTone: 'dreamcore',
    previewGradient: 'linear-gradient(135deg, #4b396b 0%, #201a30 55%, #7a4c6e 100%)',
  },
  school: {
    id: 'school',
    levelNumber: 4,
    name: 'Abandoned School',
    shortName: 'School',
    collectionTag: 'Found Footage',
    subtitle: 'Rusted locker wings, echoing gymnasium, flickering classroom strips.',
    locationCode: 'Bldg-04',
    keyItemName: 'Brass Key',
    surface: 'wood',
    fogHex: 0x090d0e,
    fogCss: '#090d0e',
    fogDensity: 0.031,
    ceilingHeight: 4.5,
    tileSize: 5.2,
    keyLightHex: 0xd4e6c7,
    keyLightIntensity: 1.08,
    hemiSkyHex: 0x5c757a,
    hemiGroundHex: 0x161611,
    hemiIntensity: 0.64,
    accentHex: '#b8c49a',
    flashlightIntensity: 74,
    flashlightColor: 0xffeccf,
    ambientTone: 'fluorescent',
    previewGradient: 'linear-gradient(135deg, #1b2623 0%, #0d1214 55%, #2a241b 100%)',
  },
  supermarket: {
    id: 'supermarket',
    levelNumber: 5,
    name: 'Dark Supermarket',
    shortName: 'Market',
    collectionTag: 'Found Footage',
    subtitle: 'Dead checkout lanes, towering empty grocery aisles, cold-storage glow.',
    locationCode: 'Store-19',
    keyItemName: 'Power Cell',
    surface: 'marble',
    fogHex: 0x080c12,
    fogCss: '#080c12',
    fogDensity: 0.027,
    ceilingHeight: 5.6,
    tileSize: 5.2,
    keyLightHex: 0xcbe3ff,
    keyLightIntensity: 1.12,
    hemiSkyHex: 0x53708d,
    hemiGroundHex: 0x16181c,
    hemiIntensity: 0.68,
    accentHex: '#63a3c7',
    flashlightIntensity: 78,
    flashlightColor: 0xf0f6ff,
    ambientTone: 'sodium',
    previewGradient: 'linear-gradient(135deg, #132232 0%, #0a0f15 58%, #281b19 100%)',
  },
  parking: {
    id: 'parking',
    levelNumber: 6,
    name: 'Underground Parking Garage',
    shortName: 'Garage',
    collectionTag: 'Found Footage',
    subtitle: 'Oil-stained concrete decks, painted hazard columns, red exit beacons.',
    locationCode: 'Level B3',
    keyItemName: 'Gate Card',
    surface: 'concrete',
    fogHex: 0x0b0a08,
    fogCss: '#0b0a08',
    fogDensity: 0.028,
    ceilingHeight: 4.2,
    tileSize: 5.8,
    keyLightHex: 0xffc073,
    keyLightIntensity: 1.08,
    hemiSkyHex: 0x565960,
    hemiGroundHex: 0x16120f,
    hemiIntensity: 0.6,
    accentHex: '#d49a45',
    flashlightIntensity: 76,
    flashlightColor: 0xffe8c2,
    ambientTone: 'emergency',
    previewGradient: 'linear-gradient(135deg, #2b2114 0%, #0f0e0c 55%, #2a1214 100%)',
  },
  hospital: {
    id: 'hospital',
    levelNumber: 7,
    name: 'Abandoned Hospital',
    shortName: 'Hospital',
    collectionTag: 'Found Footage',
    subtitle: 'Sterile cracked ceramic wards, tipped steel gurneys, surgical spots.',
    locationCode: 'Ward-7',
    keyItemName: 'Ward Badge',
    surface: 'marble',
    fogHex: 0x080f10,
    fogCss: '#080f10',
    fogDensity: 0.032,
    ceilingHeight: 4.3,
    tileSize: 5.2,
    keyLightHex: 0xb2e6e4,
    keyLightIntensity: 1.08,
    hemiSkyHex: 0x4b7476,
    hemiGroundHex: 0x121718,
    hemiIntensity: 0.64,
    accentHex: '#5ca9a4',
    flashlightIntensity: 78,
    flashlightColor: 0xe3fffc,
    ambientTone: 'clinical',
    previewGradient: 'linear-gradient(135deg, #132828 0%, #0a1314 55%, #261215 100%)',
  },
  maze: {
    id: 'maze',
    levelNumber: 8,
    name: 'Large Dark Maze',
    shortName: 'Maze',
    collectionTag: 'Found Footage',
    subtitle: 'Weathered brutalist concrete labyrinth with narrow turns and fog.',
    locationCode: 'Sector-9',
    keyItemName: 'Conduit Key',
    surface: 'concrete',
    fogHex: 0x09070a,
    fogCss: '#09070a',
    fogDensity: 0.033,
    ceilingHeight: 5.2,
    tileSize: 5.2,
    keyLightHex: 0xd9c2b8,
    keyLightIntensity: 0.92,
    hemiSkyHex: 0x4e4656,
    hemiGroundHex: 0x120e10,
    hemiIntensity: 0.58,
    accentHex: '#c94c4c',
    flashlightIntensity: 82,
    flashlightColor: 0xffdfb8,
    ambientTone: 'void',
    previewGradient: 'linear-gradient(135deg, #24191f 0%, #0b090c 55%, #2a1013 100%)',
  },
  arcade: {
    id: 'arcade',
    levelNumber: 9,
    name: 'Dreamcore — Neon Arcade',
    shortName: 'Neon Arcade',
    collectionTag: 'Dreamcore',
    subtitle: 'UV star-speckled carpet, dead cabinet rows, electric magenta haze.',
    locationCode: 'Dream-04',
    keyItemName: 'Token Core',
    surface: 'carpet',
    fogHex: 0x1a0e29,
    fogCss: '#1a0e29',
    fogDensity: 0.025,
    ceilingHeight: 4.9,
    tileSize: 5.2,
    keyLightHex: 0xff8ce3,
    keyLightIntensity: 1.18,
    hemiSkyHex: 0x6f439e,
    hemiGroundHex: 0x1b0f2c,
    hemiIntensity: 0.76,
    accentHex: '#ff52c8',
    flashlightIntensity: 68,
    flashlightColor: 0xfff0fa,
    ambientTone: 'neon',
    previewGradient: 'linear-gradient(135deg, #3b175c 0%, #140821 55%, #661d52 100%)',
  },
  subway: {
    id: 'subway',
    levelNumber: 10,
    name: 'Backrooms — Ghost Subway',
    shortName: 'Subway',
    collectionTag: 'Backrooms',
    subtitle: 'Endless tiled metro platform, rusted turnstiles, yellow edge strip.',
    locationCode: 'Line-18',
    keyItemName: 'Metro Pass',
    surface: 'concrete',
    fogHex: 0x141715,
    fogCss: '#141715',
    fogDensity: 0.029,
    ceilingHeight: 4.4,
    tileSize: 5.5,
    keyLightHex: 0xdbe6cf,
    keyLightIntensity: 1.14,
    hemiSkyHex: 0x68736a,
    hemiGroundHex: 0x1b1d1b,
    hemiIntensity: 0.66,
    accentHex: '#e6c245',
    flashlightIntensity: 74,
    flashlightColor: 0xf7ffe6,
    ambientTone: 'subway',
    previewGradient: 'linear-gradient(135deg, #252c28 0%, #0f1210 55%, #403a21 100%)',
  },
  library: {
    id: 'library',
    levelNumber: 11,
    name: 'Infinite Library',
    shortName: 'Library',
    collectionTag: 'Dreamcore',
    subtitle: 'Towering dark oak bookshelves, warm amber reading sconces, quiet aisles.',
    locationCode: 'Archive-07',
    keyItemName: 'Brass Tome',
    surface: 'wood',
    fogHex: 0x1a130d,
    fogCss: '#1a130d',
    fogDensity: 0.028,
    ceilingHeight: 5.7,
    tileSize: 5.2,
    keyLightHex: 0xffd28a,
    keyLightIntensity: 1.15,
    hemiSkyHex: 0x7d6140,
    hemiGroundHex: 0x241911,
    hemiIntensity: 0.72,
    accentHex: '#d49448',
    flashlightIntensity: 72,
    flashlightColor: 0xffe9c2,
    ambientTone: 'library',
    previewGradient: 'linear-gradient(135deg, #3c2919 0%, #140d08 55%, #523920 100%)',
  },
  bunker: {
    id: 'bunker',
    levelNumber: 12,
    name: 'Research Bunker',
    shortName: 'Bunker',
    collectionTag: 'Found Footage',
    subtitle: 'Riveted steel blast corridors, dead server racks, crimson alarm glow.',
    locationCode: 'Sector-00',
    keyItemName: 'Alpha Card',
    surface: 'concrete',
    fogHex: 0x0b0f14,
    fogCss: '#0b0f14',
    fogDensity: 0.031,
    ceilingHeight: 4.3,
    tileSize: 5.2,
    keyLightHex: 0x99ccff,
    keyLightIntensity: 1.05,
    hemiSkyHex: 0x455a70,
    hemiGroundHex: 0x11151b,
    hemiIntensity: 0.62,
    accentHex: '#ff4757',
    flashlightIntensity: 80,
    flashlightColor: 0xe8f3ff,
    ambientTone: 'bunker',
    previewGradient: 'linear-gradient(135deg, #1b2836 0%, #090c11 55%, #3d141a 100%)',
  },
};

export const MAP_ORDER: MapId[] = [
  'backrooms',
  'poolrooms',
  'cloudcore',
  'school',
  'supermarket',
  'parking',
  'hospital',
  'maze',
  'arcade',
  'subway',
  'library',
  'bunker',
];

export function getNextMapId(mapId: MapId): MapId | null {
  const idx = MAP_ORDER.indexOf(mapId);
  if (idx < 0 || idx >= MAP_ORDER.length - 1) return null;
  return MAP_ORDER[idx + 1];
}

// Expanded base map layouts: wrapped in a generous outer ring corridor by expandMapRing()
// so every level becomes ~26x24 tiles (~135m+ across!) with extra flank routes and sightlines.
// All 12 maps guarantee:
// 1. Closed outer wall perimeter '#'
// 2. Open spawn 'P' facing clear vista
// 3. Every 'E', 'K', 'S' (breaker switch), 'T' (bonus tape), and 'D' (escape door) is reachable from 'P'
const BASE_MAP_ROWS: Record<MapId, string[]> = {
  backrooms: [
    '####################',
    '#E..L...#...L..#..E#',
    '#...K...#..S...#...#',
    '#..###..#..OO..#...#',
    '#..L....#..L...#..D#',
    '#...#...###..####..#',
    '#...#...#...L..#...#',
    '#..OO...#......#...#',
    '#...L...#..OO..#..L#',
    '#..T....#......#...#',
    '#..###..####..###..#',
    '#..K.#...L.....#...#',
    '#....#..OO..P..#...#',
    '#..L.#.........#..L#',
    '#....####..##..#...#',
    '#..E.#....L....#.K.#',
    '#....#..O...O..#.S.#',
    '#....#.........#..E#',
    '#..L......L......L.#',
    '####################',
  ],
  poolrooms: [
    '####################',
    '#E...L........L...E#',
    '#..O..K..O..O..D...#',
    '#...S..........T...#',
    '#..O..L.O..O.L..O..#',
    '#..................#',
    '#..###..####..###..#',
    '#..L....#..#....L..#',
    '#..O..K.#..#..O.K..#',
    '#..........P.......#',
    '#..O..L.O..O.L..O..#',
    '#..................#',
    '#..######..######..#',
    '#..L.....S......L..#',
    '#..O....O..O....O..#',
    '#..................#',
    '#E...L........L...E#',
    '#..................#',
    '####################',
  ],
  cloudcore: [
    '####################',
    '#E...L...D....L...E#',
    '#..O..O..O..O..O...#',
    '#..K....S.......K..#',
    '#...L..##..##..L...#',
    '#......#....#......#',
    '#..OO..#..L.#..OO..#',
    '#..L...#.T..#...L..#',
    '#......#....#......#',
    '#..O...L..P.L...O..#',
    '#..................#',
    '#..###..####..###..#',
    '#..L.#...L....#.L..#',
    '#..E.#..O..O..#..E.#',
    '#....#...K....#.S..#',
    '#..L.#........#..L.#',
    '#..O...L....L...O..#',
    '#..................#',
    '####################',
  ],
  school: [
    '####################',
    '#E..L...#..L...#..E#',
    '#...K...#..D...#...#',
    '#..OO...#..OO......#',
    '#..OO.S.#..OO..#...#',
    '#...L...L......#...#',
    '###..######..####..#',
    '#...L..#...L...#...#',
    '#..OO..#...O...#..L#',
    '#..T...#...K...#...#',
    '#..L...#...L...#...#',
    '#......#.......#...#',
    '#..OO..#..OO...#...#',
    '#...L...L..P...L...#',
    '###..####..##..###.#',
    '#..E.#....L....#.S.#',
    '#....#..O...O..#.K.#',
    '#....#.........#..E#',
    '#..L......L......L.#',
    '####################',
  ],
  supermarket: [
    '####################',
    '#E...L...D....L...E#',
    '#...K....S.....K...#',
    '#..OO..OO..OO..OO..#',
    '#..OO..OO..OO..OO..#',
    '#..L...L....L...L..#',
    '#..OO..OO..OO..OO..#',
    '#..OO..OO..OO..OO..#',
    '#...T..............#',
    '#..L...#..P..#..L..#',
    '#......#.....#.....#',
    '#..OO..OO...OO..O..#',
    '#..OO..OO...OO..O..#',
    '#...L...L...L...L..#',
    '#..OO..OO...OO..O..#',
    '#..OO..OO...OO..O..#',
    '#........K...S.....#',
    '#E...L........L...E#',
    '#..................#',
    '####################',
  ],
  parking: [
    '####################',
    '#E...L...D....L...E#',
    '#..O.K..O..O..K.O..#',
    '#...S...........T..#',
    '#..O..L.O..O.L..O..#',
    '#..................#',
    '#..######..######..#',
    '#..L............L..#',
    '#..O....O..O....O..#',
    '#..........P.......#',
    '#..O..L.O..O.L..O..#',
    '#..................#',
    '#..######..######..#',
    '#..L.....K...S..L..#',
    '#..O....O..O....O..#',
    '#..................#',
    '#E...L........L...E#',
    '#..................#',
    '####################',
  ],
  hospital: [
    '####################',
    '#E..L...#..L...#..E#',
    '#..O.K..#..O.D.#.S.#',
    '#..O....#..O...#...#',
    '#...L...L......L...#',
    '##..####..##..####.#',
    '#...L...#...L..#...#',
    '#..OO...#..OO..#.K.#',
    '#..T....#......#..L#',
    '#...L...L..P...#...#',
    '#.......#......#...#',
    '##..###....###..##.#',
    '#..E..#..L..#..E...#',
    '#..O..#..K..#..O...#',
    '#..L..#..O..#..L...#',
    '#..S..#.....#......#',
    '#..OO....L....OO...#',
    '#...L.........L....#',
    '####################',
  ],
  maze: [
    '######################',
    '#E..L....#..D.L.....E#',
    '#..####..#..######...#',
    '#..#..L..#..L..K.#...#',
    '#..#..####..###..#..L#',
    '#..#.K...S..#....#...#',
    '#..#####..###..###...#',
    '#..L...#..L.#..L.#...#',
    '#..#.T.#....#....#...#',
    '#..#...###..##...#...#',
    '#..#...#....P....#...#',
    '#..L...#..#...#..L...#',
    '#..##..#..#####..##..#',
    '#..K...#....L..K.#...#',
    '#..###.###..###..#...#',
    '#..#...#..S.#....#...#',
    '#..#...L..#.#..L.#...#',
    '#..####...#.#..###...#',
    '#..E..L...#.#...L...E#',
    '######################',
  ],
  arcade: [
    '####################',
    '#E...L...D....L...E#',
    '#..OO..K...K..OO...#',
    '#..L...O...O...L...#',
    '#....S..###..S.....#',
    '#..OO...#.#...OO...#',
    '#..L....#.#....L...#',
    '#..OO..O...O..OO...#',
    '#....T..L.L........#',
    '#...OO.....P..OO...#',
    '#...L...OO.....L...#',
    '#..###..####..###..#',
    '#..L....#..#....L..#',
    '#..OO...#K.#...OO..#',
    '#..E....#..#....E..#',
    '#...L..........L...#',
    '#..OO..O...O..OO...#',
    '#..................#',
    '####################',
  ],
  subway: [
    '######################',
    '#E..L.....D.....L...E#',
    '#..O..O...O...O..O...#',
    '#...K..S.....S..K....#',
    '#..L...#######...L...#',
    '#..#...#..T..#...#...#',
    '#..O...#.....#...O...#',
    '#..L...L..P..L...L...#',
    '#..O...#.....#...O...#',
    '#..#...#######...#...#',
    '#..L.............L...#',
    '#..O..O..K..O..O..O..#',
    '#..E..L.......L..E...#',
    '#..OO....OO.....OO...#',
    '#..L.............L...#',
    '#..O..O...O...O..O...#',
    '#E......L...L.......E#',
    '######################',
  ],
  library: [
    '####################',
    '#E..L...D....L....E#',
    '#..OO..OO..OO..OO..#',
    '#..K...S.....S..K..#',
    '#..OO..OO..OO..OO..#',
    '#..L...L....L...L..#',
    '#..###..#..#..###..#',
    '#..L....#..#....L..#',
    '#..OO..#..T.#..OO..#',
    '#......#..P.#......#',
    '#..OO..#....#..OO..#',
    '#..L...L....L...L..#',
    '#..OO..OO..OO..OO..#',
    '#..E...K....OO..E..#',
    '#..OO..OO..OO..OO..#',
    '#..L...L....L...L..#',
    '#..................#',
    '####################',
  ],
  bunker: [
    '######################',
    '#E..L...#..D..#..L..E#',
    '#..OO.K.#..O..#.K.O..#',
    '#..L..S.#..L..#.S.L..#',
    '###..####..#..####..##',
    '#...L......#......L..#',
    '#..OO..###...###..O..#',
    '#..L...#...T...#..L..#',
    '#..#...#...P...#..#..#',
    '#..O...#..###..#..O..#',
    '#..L...L...K...L..L..#',
    '###..####..#..####..##',
    '#..E..O.#..L..#.O.E..#',
    '#..L....#..O..#...L..#',
    '#..OO...#.....#..OO..#',
    '#..L......L......L...#',
    '######################',
  ],
};

/**
 * Wraps each base architectural grid in a wide outer perimeter hall ring with
 * pillars, flanking corridors, extra lights, and breached doorways into the core wing.
 * Expands every map from ~20x19 to ~26x24 tiles (~135m x 125m+ playable arena!).
 */
function expandMapRing(base: string[]): string[] {
  const innerH = base.length;
  const innerW = base[0].length;
  const padX = 3; // 1 outer wall + 2 wide outer gallery corridor tiles per side
  const padY = 3;
  const outW = innerW + padX * 2;
  const outH = innerH + padY * 2;

  const grid: string[][] = Array.from({ length: outH }, (_, r) =>
    Array.from({ length: outW }, (_, c) => {
      if (r === 0 || r === outH - 1 || c === 0 || c === outW - 1) return '#';
      return '.';
    }),
  );

  // Copy original interior centered inside the expanded hall
  for (let r = 0; r < innerH; r++) {
    for (let c = 0; c < innerW; c++) {
      grid[r + padY][c + padX] = base[r][c];
    }
  }

  // Open generous doorway breaches along the old inner perimeter wall so the outer ring
  // seamlessly loops around the interior wings (all four sides, avoiding corners)
  const midC = Math.floor(outW / 2);
  const midR = Math.floor(outH / 2);
  const breachCols = [padX + 3, midC - 1, midC, outW - padX - 4];
  const breachRows = [padY + 3, midR - 1, midR, outH - padY - 4];

  for (const bc of breachCols) {
    if (bc > padX + 1 && bc < outW - padX - 2) {
      grid[padY][bc] = '.';
      grid[outH - padY - 1][bc] = '.';
      // Ensure immediate interior tile isn't blocking the doorway
      if (grid[padY + 1][bc] === '#') grid[padY + 1][bc] = '.';
      if (grid[outH - padY - 2][bc] === '#') grid[outH - padY - 2][bc] = '.';
    }
  }
  for (const br of breachRows) {
    if (br > padY + 1 && br < outH - padY - 2) {
      grid[br][padX] = '.';
      grid[br][outW - padX - 1] = '.';
      if (grid[br][padX + 1] === '#') grid[br][padX + 1] = '.';
      if (grid[br][outW - padX - 2] === '#') grid[br][outW - padX - 2] = '.';
    }
  }

  // Place ambient ceiling lights and architectural props along the outer corridor ring
  for (let c = 4; c < outW - 4; c += 5) {
    grid[1][c] = 'L';
    grid[outH - 2][c] = 'L';
  }
  for (let r = 4; r < outH - 4; r += 5) {
    grid[r][1] = 'L';
    grid[r][outW - 2] = 'L';
  }

  // Scatter tasteful corner/mid-gallery props well away from breaches
  for (const pr of [2, outH - 3]) {
    for (const pc of [2, Math.floor(outW / 3), Math.floor((outW * 2) / 3), outW - 3]) {
      if (grid[pr][pc] === '.') grid[pr][pc] = 'O';
    }
  }
  for (const pr of [Math.floor(outH / 3), Math.floor((outH * 2) / 3)]) {
    if (grid[pr][2] === '.') grid[pr][2] = 'O';
    if (grid[pr][outW - 3] === '.') grid[pr][outW - 3] = 'O';
  }

  // Add 2 extra flanking enemy spawns in opposite outer corners
  grid[1][1] = 'E';
  grid[outH - 2][outW - 2] = 'E';

  // Place 3 interactive Puzzle Terminals ('X') across opposite outer corridors
  // so every level offers a varied trio of puzzles to solve!
  const puzzleCandidates: Array<[number, number]> = [
    [outH - 2, midC - 2],
    [1, midC + 2],
    [midR, 1],
    [midR, outW - 2],
    [outH - 2, midC + 4],
    [1, midC - 4],
  ];
  let placedPuzzles = 0;
  for (const [pr, pc] of puzzleCandidates) {
    if (placedPuzzles >= 3) break;
    if (grid[pr]?.[pc] === '.') {
      grid[pr][pc] = 'X';
      placedPuzzles += 1;
    }
  }

  return grid.map((row) => row.join(''));
}

const RAW_MAP_ROWS: Record<MapId, string[]> = {
  backrooms: expandMapRing(BASE_MAP_ROWS.backrooms),
  poolrooms: expandMapRing(BASE_MAP_ROWS.poolrooms),
  cloudcore: expandMapRing(BASE_MAP_ROWS.cloudcore),
  school: expandMapRing(BASE_MAP_ROWS.school),
  supermarket: expandMapRing(BASE_MAP_ROWS.supermarket),
  parking: expandMapRing(BASE_MAP_ROWS.parking),
  hospital: expandMapRing(BASE_MAP_ROWS.hospital),
  maze: expandMapRing(BASE_MAP_ROWS.maze),
  arcade: expandMapRing(BASE_MAP_ROWS.arcade),
  subway: expandMapRing(BASE_MAP_ROWS.subway),
  library: expandMapRing(BASE_MAP_ROWS.library),
  bunker: expandMapRing(BASE_MAP_ROWS.bunker),
};

const MAP_SPAWN_YAW: Record<MapId, number> = {
  backrooms: Math.PI / 2,
  poolrooms: 0,
  cloudcore: 0,
  school: Math.PI / 2,
  supermarket: 0,
  parking: Math.PI / 2,
  hospital: 0,
  maze: 0,
  arcade: 0,
  subway: 0,
  library: 0,
  bunker: 0,
};

function propSeedRandom(seed: number): number {
  const s = Math.sin(seed * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Deterministic prop Y-rotation shared between 3D geometry builder and 2D physics hitboxes
 * so every rotated locker, bed, cabinet, shelf, and server rack has an exact collider.
 */
export function getPropRotationY(mapId: MapId, seed: number): number {
  const rnd = propSeedRandom(seed);
  if (mapId === 'school' || mapId === 'library') {
    return rnd > 0.5 ? Math.PI / 2 : 0;
  }
  if (mapId === 'hospital' || mapId === 'arcade' || mapId === 'bunker') {
    return Math.floor(rnd * 4) * (Math.PI / 2);
  }
  return 0;
}

/**
 * Returns exact half-extents (hx, hz) matching the visible 3D prop plinth in mapBuilder.ts.
 */
export function getPropHalfExtents(
  mapId: MapId,
  tileSize: number,
  seed: number,
): { hx: number; hz: number } {
  const rotY = getPropRotationY(mapId, seed);
  const swapXZ = Math.abs(Math.sin(rotY)) > 0.5;
  let w = tileSize * 0.56;
  let d = tileSize * 0.56;

  switch (mapId) {
    case 'backrooms': {
      const side = tileSize * 0.56 + 0.14;
      w = side;
      d = side;
      break;
    }
    case 'poolrooms': {
      const side = tileSize * 0.38 + 0.38;
      w = side;
      d = side;
      break;
    }
    case 'cloudcore': {
      const side = tileSize * 0.58;
      w = side;
      d = side;
      break;
    }
    case 'school': {
      w = tileSize * 0.62 + 0.04;
      d = tileSize * 0.34 + 0.04;
      break;
    }
    case 'supermarket': {
      w = tileSize * 0.68;
      d = tileSize * 0.56;
      break;
    }
    case 'parking': {
      const side = tileSize * 0.38 + 0.28;
      w = side;
      d = side;
      break;
    }
    case 'hospital': {
      w = tileSize * 0.58;
      d = tileSize * 0.42;
      break;
    }
    case 'arcade': {
      // Two upright arcade cabinets placed at side = ±0.52 (width 0.85, depth + deck overhang)
      w = 1.89;
      d = 0.94;
      break;
    }
    case 'subway': {
      const side = tileSize * 0.34 + 0.34;
      w = side;
      d = side;
      break;
    }
    case 'library': {
      w = tileSize * 0.64 + 0.08;
      d = 0.7;
      break;
    }
    case 'bunker': {
      w = 1.21;
      d = 1.08;
      break;
    }
    default: {
      const side = tileSize * 0.62 + 0.26;
      w = side;
      d = side;
      break;
    }
  }

  return swapXZ ? { hx: d / 2, hz: w / 2 } : { hx: w / 2, hz: d / 2 };
}

export function parseMapGrid(mapId: MapId): MapGridDefinition {
  const meta = MAP_THEMES[mapId];
  const rows = RAW_MAP_ROWS[mapId];
  const height = rows.length;
  const width = rows[0].length;
  let spawnTile = { col: Math.floor(width / 2), row: Math.floor(height / 2), yaw: MAP_SPAWN_YAW[mapId] };
  const enemySpawns: Array<{ col: number; row: number }> = [];
  const lightTiles: Array<{ col: number; row: number }> = [];
  const propTiles: Array<{ col: number; row: number }> = [];
  const keyTiles: Array<{ col: number; row: number }> = [];
  const breakerTiles: Array<{ col: number; row: number }> = [];
  const puzzleTiles: Array<{ col: number; row: number }> = [];
  let tapeTile: { col: number; row: number } | null = null;
  let doorTile = { col: Math.floor(width / 2), row: 1 };

  for (let row = 0; row < height; row++) {
    const line = rows[row];
    for (let col = 0; col < width; col++) {
      const ch = line[col];
      if (ch === 'P') {
        spawnTile = { col, row, yaw: MAP_SPAWN_YAW[mapId] };
      } else if (ch === 'E') {
        enemySpawns.push({ col, row });
      } else if (ch === 'L') {
        lightTiles.push({ col, row });
      } else if (ch === 'O') {
        propTiles.push({ col, row });
      } else if (ch === 'K') {
        keyTiles.push({ col, row });
      } else if (ch === 'S') {
        breakerTiles.push({ col, row });
      } else if (ch === 'X') {
        puzzleTiles.push({ col, row });
      } else if (ch === 'T') {
        tapeTile = { col, row };
      } else if (ch === 'D') {
        doorTile = { col, row };
      }
    }
  }

  return {
    meta,
    rows,
    width,
    height,
    spawnTile,
    enemySpawns,
    lightTiles,
    propTiles,
    keyTiles,
    breakerTiles,
    puzzleTiles,
    tapeTile,
    doorTile,
  };
}

export function isSolidCell(grid: MapGridDefinition, col: number, row: number): boolean {
  if (row < 0 || row >= grid.height || col < 0 || col >= grid.width) return true;
  const ch = grid.rows[row][col];
  return ch === '#' || ch === 'O';
}

export function isWallCell(grid: MapGridDefinition, col: number, row: number): boolean {
  if (row < 0 || row >= grid.height || col < 0 || col >= grid.width) return true;
  return grid.rows[row][col] === '#';
}

export function tileToWorld(grid: MapGridDefinition, col: number, row: number): { x: number; z: number } {
  const ts = grid.meta.tileSize;
  const x = (col - grid.width / 2 + 0.5) * ts;
  const z = (row - grid.height / 2 + 0.5) * ts;
  return { x, z };
}

export function worldToTile(grid: MapGridDefinition, x: number, z: number): { col: number; row: number } {
  const ts = grid.meta.tileSize;
  const col = Math.floor(x / ts + grid.width / 2);
  const row = Math.floor(z / ts + grid.height / 2);
  return { col, row };
}

export interface AABB2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function getSolidColliders(grid: MapGridDefinition): AABB2D[] {
  const ts = grid.meta.tileSize;
  const boxes: AABB2D[] = [];
  let propIdx = 0;

  for (let row = 0; row < grid.height; row++) {
    for (let col = 0; col < grid.width; col++) {
      const ch = grid.rows[row][col];
      if (ch === '#') {
        const { x, z } = tileToWorld(grid, col, row);
        // Match visible wall + baseboard trim width cleanly so camera doesn't clip baseboards
        const h = ts / 2 + 0.04;
        boxes.push({ minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h });
      } else if (ch === 'O') {
        const { x, z } = tileToWorld(grid, col, row);
        const { hx, hz } = getPropHalfExtents(grid.meta.id, ts, propIdx + 17);
        propIdx += 1;
        boxes.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz });
      } else if (ch === 'S') {
        // Breaker switch console physical cabinet (0.95 x 0.56)
        const { x, z } = tileToWorld(grid, col, row);
        boxes.push({ minX: x - 0.48, maxX: x + 0.48, minZ: z - 0.3, maxZ: z + 0.3 });
      } else if (ch === 'X') {
        // Interactive puzzle terminal desk console (1.1 x 0.72)
        const { x, z } = tileToWorld(grid, col, row);
        boxes.push({ minX: x - 0.55, maxX: x + 0.55, minZ: z - 0.36, maxZ: z + 0.36 });
      }
    }
  }
  return boxes;
}
