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
    fogDensity: 0.038,
    ceilingHeight: 3.9,
    tileSize: 4.0,
    keyLightHex: 0xfff0a8,
    keyLightIntensity: 1.25,
    hemiSkyHex: 0xc2b26e,
    hemiGroundHex: 0x453d1c,
    hemiIntensity: 0.78,
    accentHex: '#e0c65a',
    flashlightIntensity: 55,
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
    fogDensity: 0.028,
    ceilingHeight: 5.2,
    tileSize: 4.2,
    keyLightHex: 0xeaffff,
    keyLightIntensity: 1.45,
    hemiSkyHex: 0xc6f2f5,
    hemiGroundHex: 0x3c7d86,
    hemiIntensity: 0.95,
    accentHex: '#59cdd4',
    flashlightIntensity: 32,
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
    fogDensity: 0.032,
    ceilingHeight: 5.6,
    tileSize: 4.2,
    keyLightHex: 0xf7cfde,
    keyLightIntensity: 1.32,
    hemiSkyHex: 0xa799cf,
    hemiGroundHex: 0x2d243b,
    hemiIntensity: 0.88,
    accentHex: '#d989b5',
    flashlightIntensity: 48,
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
    fogDensity: 0.044,
    ceilingHeight: 4.4,
    tileSize: 4.0,
    keyLightHex: 0xd4e6c7,
    keyLightIntensity: 1.05,
    hemiSkyHex: 0x5c757a,
    hemiGroundHex: 0x161611,
    hemiIntensity: 0.6,
    accentHex: '#b8c49a',
    flashlightIntensity: 68,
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
    fogDensity: 0.039,
    ceilingHeight: 5.4,
    tileSize: 4.0,
    keyLightHex: 0xcbe3ff,
    keyLightIntensity: 1.08,
    hemiSkyHex: 0x53708d,
    hemiGroundHex: 0x16181c,
    hemiIntensity: 0.64,
    accentHex: '#63a3c7',
    flashlightIntensity: 72,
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
    fogDensity: 0.04,
    ceilingHeight: 4.0,
    tileSize: 4.4,
    keyLightHex: 0xffc073,
    keyLightIntensity: 1.05,
    hemiSkyHex: 0x565960,
    hemiGroundHex: 0x16120f,
    hemiIntensity: 0.56,
    accentHex: '#d49a45',
    flashlightIntensity: 70,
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
    fogDensity: 0.046,
    ceilingHeight: 4.2,
    tileSize: 4.0,
    keyLightHex: 0xb2e6e4,
    keyLightIntensity: 1.05,
    hemiSkyHex: 0x4b7476,
    hemiGroundHex: 0x121718,
    hemiIntensity: 0.6,
    accentHex: '#5ca9a4',
    flashlightIntensity: 72,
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
    fogDensity: 0.049,
    ceilingHeight: 5.0,
    tileSize: 4.0,
    keyLightHex: 0xd9c2b8,
    keyLightIntensity: 0.88,
    hemiSkyHex: 0x4e4656,
    hemiGroundHex: 0x120e10,
    hemiIntensity: 0.54,
    accentHex: '#c94c4c',
    flashlightIntensity: 76,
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
    fogDensity: 0.036,
    ceilingHeight: 4.8,
    tileSize: 4.0,
    keyLightHex: 0xff8ce3,
    keyLightIntensity: 1.15,
    hemiSkyHex: 0x6f439e,
    hemiGroundHex: 0x1b0f2c,
    hemiIntensity: 0.72,
    accentHex: '#ff52c8',
    flashlightIntensity: 62,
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
    fogDensity: 0.041,
    ceilingHeight: 4.2,
    tileSize: 4.2,
    keyLightHex: 0xdbe6cf,
    keyLightIntensity: 1.1,
    hemiSkyHex: 0x68736a,
    hemiGroundHex: 0x1b1d1b,
    hemiIntensity: 0.62,
    accentHex: '#e6c245',
    flashlightIntensity: 68,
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
    fogDensity: 0.04,
    ceilingHeight: 5.5,
    tileSize: 4.0,
    keyLightHex: 0xffd28a,
    keyLightIntensity: 1.12,
    hemiSkyHex: 0x7d6140,
    hemiGroundHex: 0x241911,
    hemiIntensity: 0.68,
    accentHex: '#d49448',
    flashlightIntensity: 65,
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
    fogDensity: 0.044,
    ceilingHeight: 4.1,
    tileSize: 4.0,
    keyLightHex: 0x99ccff,
    keyLightIntensity: 1.0,
    hemiSkyHex: 0x455a70,
    hemiGroundHex: 0x11151b,
    hemiIntensity: 0.58,
    accentHex: '#ff4757',
    flashlightIntensity: 74,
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

// All 12 maps guarantee:
// 1. Closed outer wall perimeter '#'
// 2. Open spawn 'P' facing clear vista
// 3. Every 'E', 'K', 'S' (breaker switch), 'T' (bonus tape), and 'D' (escape door) is reachable from 'P'
const RAW_MAP_ROWS: Record<MapId, string[]> = {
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
  for (let row = 0; row < grid.height; row++) {
    for (let col = 0; col < grid.width; col++) {
      const ch = grid.rows[row][col];
      if (ch === '#') {
        const { x, z } = tileToWorld(grid, col, row);
        const h = ts / 2;
        boxes.push({ minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h });
      } else if (ch === 'O') {
        const { x, z } = tileToWorld(grid, col, row);
        const h = grid.meta.id === 'parking' || grid.meta.id === 'poolrooms' || grid.meta.id === 'subway' ? ts * 0.24 : ts * 0.36;
        boxes.push({ minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h });
      }
    }
  }
  return boxes;
}
