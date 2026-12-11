// Every fixed number the machine runs on, in one place: the table's size, the physics clock, the
// flippers' geometry, what each shot pays, what each hard hit costs the hardware, and the prices
// of the repairs. Nothing here simulates or draws; every other file reads it.

/** The logical frame every scene is composed in; the canvas scales it to the window. */
export const FRAME = { width: 1024, height: 640 };

export const DEG = Math.PI / 180;

/**
 * The physics clock: the ball is integrated in 1/960 s steps, sixteen of them to a 60 Hz frame.
 * A fast ball moves about 1.5 units a step, well under its radius, so it never tunnels.
 */
export const PHYSICS = {
  step: 1 / 960,
  substeps: 16,
  gravity: 1300,
  maxSpeed: 1700,
  drag: 0.14,
  wallBounce: 0.36,
  wallGrip: 0.02,
  ballBounce: 0.92,
  ballRadius: 10,
};

/** The playfield, in table units: x across the table, y up it from the drain (0) to the far end. */
export const TABLE = {
  halfWidth: 300,
  drainLine: 18,
  wallTop: 700,
  arcRadius: 140,
  topY: 840,
  wallHeight: 26,
  launchX: 272,
  launchY: 52,
  launchSpeed: 1400,
};

/** Flippers: pivots, length, the arc they sweep, and how a worn flipper moves. */
export const FLIPPERS = {
  leftPivot: { x: -95, y: 112 },
  rightPivot: { x: 95, y: 112 },
  length: 100,
  radius: 9,
  restAngle: -30 * DEG,
  upAngle: 26 * DEG,
  upSpeed: 12.5,
  downSpeed: 5.5,
  weakScale: 0.6,
  restitution: 0.15,
  maxKick: 1450,
};

/** Pop bumpers: where they stand, how hard they throw the ball, and what a hit pays. */
export const BUMPERS = {
  radius: 32,
  height: 34,
  kick: 560,
  restitution: 0.95,
  points: 5000,
  seats: [
    { x: -82, y: 545 },
    { x: 82, y: 545 },
    { x: 0, y: 645 },
  ],
};

export const SLINGSHOTS = {
  points: 1200,
  kick: 430,
  damage: 0.25,
  wear: 1.5,
  // Round rubbers, set so the gap to the lane rail is narrower than the ball: nothing can get
  // behind them, so there is no wedge to rattle around in.
  seats: [
    { x: -196, y: 212, r: 30 },
    { x: 196, y: 212, r: 30 },
  ],
};

/** Drop targets: a bank of four facing the flippers. All four down arms the jackpot. */
export const DROP_TARGETS = {
  points: 7500,
  wear: 1,
  damage: 0.2,
  halfWidth: 30,
  y: 430,
  xs: [-105, -35, 35, 105],
};

/** Standup targets: three a side on the flanks. */
export const STANDUPS = {
  points: 6000,
  wear: 1.2,
  damage: 0.3,
  radius: 13,
  // Kept a ball-width clear of the inlane rails at x=+/-244: a narrower gap pinches the ball in
  // place and it rattles on the standup for ever instead of coming back into play.
  seats: [
    { x: -198, y: 330 }, { x: -198, y: 388 }, { x: -198, y: 446 },
    { x: 198, y: 330 }, { x: 198, y: 388 }, { x: 198, y: 446 },
  ],
};

/** The three rollover lanes under the top arc; all three lit earn a service coupon. */
export const TOP_LANES = {
  points: 10000,
  wear: 0.6,
  damage: 0.15,
  y: 800,
  xs: [-140, 0, 140],
  dividerX: [-90, 90],
};

/** Wire ramps: a mouth the ball enters, a rail it rides, an exit at the far side of the table. */
export const RAMPS = {
  points: 25000,
  wear: 8,
  damage: 1.2,
  speed: 620,
  mouthRadius: 27,
  jamBounce: 0.34,
  defs: [
    {
      id: 'LEFT RAMP',
      mouth: { x: -178, y: 486 },
      path: [
        { x: -178, y: 486 }, { x: -208, y: 528 }, { x: -226, y: 584 },
        { x: -232, y: 646 }, { x: -222, y: 704 }, { x: -192, y: 754 },
        { x: -148, y: 786 }, { x: -104, y: 802 },
      ],
      exit: { x: -92, y: 806, vx: 40, vy: -30 },
    },
    {
      id: 'RIGHT RAMP',
      mouth: { x: 178, y: 486 },
      path: [
        { x: 178, y: 486 }, { x: 208, y: 528 }, { x: 226, y: 584 },
        { x: 232, y: 646 }, { x: 222, y: 704 }, { x: 192, y: 754 },
        { x: 148, y: 786 }, { x: 104, y: 802 },
      ],
      exit: { x: 92, y: 806, vx: -40, vy: -30 },
    },
  ],
};

/** Orbits: a switch at the top of each side lane, scored when the ball sweeps through. */
export const ORBITS = {
  points: 15000,
  wear: 0.5,
  damage: 0.5,
  railX: 244,
  railLow: 580,
  railHigh: 692,
  switchY: 646,
  cooldown: 0.9,
  seats: [{ x: -272, y: 646, side: -1 }, { x: 232, y: 712, side: 1 }],
};

/** The jackpot: armed by clearing the target bank, collected on either ramp. */
export const JACKPOT = { points: 250000 };

/**
 * The damage model. A drain is the expensive one: it takes 7% of the table with it, and the table
 * does not heal between balls. A repair costs points; the condition it buys is the multiplier.
 */
export const DAMAGE = {
  drain: 7,
  nudge: 1.5,
  flipperShot: 0.8,
  flipperWear: 5,
  bumper: 0.4,
  bumperWear: 20,
  ramp: 1.2,
  rampWear: 12,
  sling: 0.25,
  target: 0.2,
  orbit: 0.5,
  lane: 0.15,
  repairWear: 20,
  breakAt: 100,
  floor: 5,
  ceiling: 100,
  /** Multiplier is the table's condition, one step per 5%: 100% x2.0, 92% x1.8, 63% x1.2. The half
   * point of grace means the number printed on the panel and the number printed next to it agree. */
  multiplier(condition) {
    return Math.floor((condition + 0.5) / 5) / 10;
  },
};

/**
 * The service ledger: three rows, each with its exact price, what it buys, and what it costs.
 * The patch is the cheapest condition per point; a part repair is the only way to bring a dead
 * part back. Riding it out costs nothing and keeps every point.
 */
export const REPAIRS = [
  { key: 'flipper', label: 'REPLACE FLIPPER', price: 120000, condition: 6, restores: 'flipper' },
  { key: 'ramp', label: 'UNJAM RAMP', price: 85000, condition: 5, restores: 'ramp' },
  { key: 'bumper', label: 'REBUILD BUMPER', price: 60000, condition: 4, restores: 'bumper' },
  { key: 'patch', label: 'PATCH TABLE', price: 150000, condition: 12, restores: 'table' },
];
export const COUPON = { discount: 0.25 };

/** Three balls, and nothing resets between them. */
export const BALLS = 3;

/** The rival to beat, and the rank the machine starts you at. */
export const RIVAL = { name: 'INSPECTOR VOSS', score: 1480000, rank: 3, field: 12 };

export const COLORS = {
  room: '#05080b',
  roomGlow: '#0d2a2c',
  cabinet: '#161d24',
  cabinetEdge: '#2c3a45',
  cabinetArt: '#8a4a1c',
  hazard: '#c98a2b',
  surface: '#142732',
  surfaceFar: '#183039',
  surfaceGlow: '#1b524c',
  art: '#3a8883',
  artDim: '#235a57',
  amber: '#f0a23a',
  amberDim: '#8a5c1e',
  teal: '#45d6c4',
  red: '#e0533a',
  redDim: '#6d2a1f',
  steel: '#9fb3c0',
  steelDark: '#4a5a66',
  ball: '#d7e2ea',
  ink: '#e8f0f4',
  muted: '#7d8f9b',
  panel: 'rgba(6,12,15,0.86)',
  panelEdge: 'rgba(120,180,190,0.35)',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const MONO = '"Consolas", "SF Mono", ui-monospace, monospace';

export const BEST_KEY = 'table-remembers.best';
