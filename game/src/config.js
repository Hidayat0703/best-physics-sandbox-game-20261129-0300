// Config: every tunable number for Jembatan & Runtuh lives here, in one place.
// The game is "Jembatan & Runtuh" (Bridges & Collapse): a 2D canvas physics
// sandbox. Build with beams, balls, wheels, springs, ropes and blocks, then
// press Play and watch verlet physics decide whether it stands or falls.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const GRAVITY = 1500; // px per second squared
export const GROUND_Y = 620;
export const SOLVER_ITERATIONS = 10;
export const DAMPING = 0.999;
export const SEED = 20261129;

// Material budget: every part costs "bahan" (material). Spend it wisely.
export const COST = { beam: 4, ball: 6, wheel: 8, spring: 5, rope: 3, block: 10, cart: 15 };
export const BEAM_MAX_LEN = 170;
export const BEAM_MIN_LEN = 24;
export const SNAP_RADIUS = 26;
export const GRID = 20;

// Beam strain at which a beam snaps (1.0 = rest length). Springs never snap.
export const BEAM_BREAK_STRAIN = 1.14;
export const ROPE_BREAK_STRAIN = 1.35;
export const SPRING_STIFFNESS = 0.35;

// Colours: warm workshop palette — timber, steel, rope and sky.
export const PALETTE = {
  skyTop: '#7ec8e3', skyBottom: '#dff3fb',
  hillFar: '#9ccb8e', hillNear: '#7fb069',
  groundTop: '#8a6b46', groundFill: '#6b4f30', groundEdge: '#4e3820',
  chasm: '#3a2c1c',
  beam: '#a9713a', beamEdge: '#7c4f22', beamStress: '#d43d2a',
  steel: '#5b6b7a', steelEdge: '#37424e',
  rope: '#c9a86a',
  ball: '#e4572e', ballEdge: '#a83218',
  wheel: '#2b2d42', wheelHub: '#f4f1de',
  block: '#e9c46a', blockEdge: '#b08934',
  cart: '#e63946', cartEdge: '#9d1f2a',
  goal: '#2a9d8f', goalEdge: '#1d6f64',
  flag: '#ef476f',
  ink: '#22303c', panel: 'rgba(255,255,255,0.92)', panelEdge: '#22303c',
  accent: '#f4a261', star: '#f7b801',
};

export const TOOLS = [
  { id: 'beam', key: '1', label: 'Balok', hint: 'Seret · 4 bahan' },
  { id: 'ball', key: '2', label: 'Bola', hint: 'Klik · 6 bahan' },
  { id: 'wheel', key: '3', label: 'Roda', hint: 'Klik · 8 bahan' },
  { id: 'spring', key: '4', label: 'Pegas', hint: 'Seret · 5 bahan' },
  { id: 'rope', key: '5', label: 'Tali', hint: 'Seret · 3 bahan' },
  { id: 'block', key: '6', label: 'Balok Kotak', hint: 'Klik · 10 bahan' },
  { id: 'cart', key: '7', label: 'Gerobak', hint: 'Klik · 15 bahan' },
  { id: 'delete', key: '8', label: 'Hapus', hint: 'Klik bagian' },
];

// The three challenges. Each names its goal, its budget and its star lines.
export const CHALLENGES = [
  {
    id: 'bridge', name: 'JEMBATAN', title: 'Jembatan di Atas Jurang',
    goal: 'Bangun jembatan melintasi jurang, lalu gerobak melintas sampai bendera hijau.',
    budget: 100, stars: [60, 90],
    chasm: { x0: 520, x1: 780 },
    cartStart: { x: 430, y: 560 }, goalX: 860,
    hint: 'Balok segitiga (truss) paling kuat. Pegas meredam guncangan.',
  },
  {
    id: 'tower', name: 'MENARA', title: 'Menara Tahan Gempa',
    goal: 'Bangun menara setinggi garis kuning, lalu tahan gempa 4 detik tanpa runtuh.',
    budget: 120, stars: [70, 100],
    targetY: 300, quakeSeconds: 4,
    hint: 'Pondasi lebar, segitiga di bawah. Tali menahan goyangan.',
  },
  {
    id: 'launch', name: 'LONTAR', title: 'Lontar ke Sasaran',
    goal: 'Lontarkan bola ke dalam cincin hijau. Pegas adalah ketapelmu.',
    budget: 60, stars: [30, 45],
    goalRing: { x: 1060, y: 300, r: 48 },
    ballStart: { x: 210, y: 560 },
    hint: 'Tarik pegas jauh, lepas saat bola mengarah ke cincin.',
  },
];
