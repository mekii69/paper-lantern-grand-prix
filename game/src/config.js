// Paper Lantern Grand Prix — one night-market circuit, eight karts, three laps.
// Every number the race balances on lives here so the other modules stay about behaviour.

export const TRACK = {
  width: 176,              // asphalt width in world units
  laps: 3,
  // Centreline control points of the Lantern Market circuit (closed loop, Catmull-Rom).
  // The start/finish straight is the long bottom run; the hairpin bites at the top left.
  points: [
    [950, 1680], [1600, 1680], [2200, 1520], [2660, 1100], [2560, 640],
    [2050, 760], [1630, 470], [1160, 620], [760, 400], [420, 730],
    [360, 1230], [520, 1590],
  ],
  samples: 720,            // centreline samples the whole game measures progress against
};

export const KART = {
  radius: 21,
  accel: 340,
  brake: 460,
  reverseMax: 120,
  topSpeed: 430,
  boostSpeed: 610,
  offTrackSpeed: 215,      // grass and market cobbles drag hard
  turnRate: 2.55,          // radians per second at full lock
  grip: 7.5,               // lateral velocity killed per second (drift lowers it)
  driftGrip: 2.1,
  driftTurn: 1.45,         // steering multiplier while drifting
  driftChargeSeconds: 0.9, // hold a drift this long to earn the release mini-boost
};

export const ITEMS = {
  chili:   { name: 'Ember Chili',   icon: '🌶', blurb: 'Boost!' },
  shield:  { name: 'Bubble Shield', icon: '🫧', blurb: 'Blocks one hit' },
  ink:     { name: 'Ink Slick',     icon: '🖤', blurb: 'Drops a spin slick' },
  cracker: { name: 'Firecracker',   icon: '🧨', blurb: 'Stuns the kart it hits' },
};
// Item rows sit at these fractions of a lap; three boxes across the road each.
export const ITEM_ROWS = [0.10, 0.26, 0.42, 0.58, 0.74, 0.90];
export const ITEM_RESPAWN = 6; // seconds

// The field: you plus seven night-market regulars, each with a colour and a temperament.
export const RACERS = [
  { name: 'YOU',   body: '#ffcf3f', trim: '#c62f3b', helmet: '#fff3d6', skill: 1.0,  player: true },
  { name: 'MISO',  body: '#e5484d', trim: '#7a1f2b', helmet: '#ffe9e9', skill: 0.985 },
  { name: 'BASIL', body: '#46a758', trim: '#1d4d2b', helmet: '#e6f6e9', skill: 0.972 },
  { name: 'PLUM',  body: '#8e4ec6', trim: '#4a2570', helmet: '#f3e8ff', skill: 0.995 },
  { name: 'SODA',  body: '#30a2c7', trim: '#175a73', helmet: '#e3f6fd', skill: 0.958 },
  { name: 'PEACH', body: '#f76b15', trim: '#8a3a08', helmet: '#fff1e5', skill: 0.978 },
  { name: 'MINT',  body: '#12a594', trim: '#0a5c53', helmet: '#e0fbf6', skill: 0.949 },
  { name: 'COCOA', body: '#a18072', trim: '#5b4238', helmet: '#f7ece6', skill: 0.966 },
];

export const COUNTDOWN_SECONDS = 3.6; // 3 · 2 · 1 · GO, with lights
export const VIEW = { width: 1280, height: 720, zoom: 0.92 };
