// Street Strikers — tuning constants, teams and pitch geometry.
// One clear job: every number the rest of the game reads lives here.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const PITCH = {
  left: 70, right: 1210, top: 96, bottom: 664,
  goalTop: 300, goalBottom: 420,
  goalDepth: 26,
};

export const MATCH_SECONDS = 120;

export const TEAMS = {
  home: { name: 'EMBER FC', short: 'EMB', shirt: '#e23b2e', trim: '#ffd23e', skin: '#f2c89b' },
  away: { name: 'TIDE FC', short: 'TID', shirt: '#1e6fd9', trim: '#ffffff', skin: '#8a5a34' },
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 320,
  accel: 1500,
  staminaMax: 100,
  sprintDrain: 34,
  staminaRegen: 22,
  kickPower: 620,
  shotPower: 880,
  passPower: 520,
  trapRadius: 34,
};

export const BALL = {
  radius: 9,
  friction: 0.985,         // per-frame damping factor at 60fps (scaled by dt)
  stopSpeed: 6,
  maxSpeed: 980,
};

// 5-a-side formations: [goalkeeper, defender, mid, winger, striker]
// x/y are fractions of the pitch, measured from the team's own goal.
export const FORMATION_HOME = [
  { x: 0.05, y: 0.50, role: 'GK' },
  { x: 0.24, y: 0.28, role: 'DF' },
  { x: 0.30, y: 0.72, role: 'DF' },
  { x: 0.52, y: 0.50, role: 'MF' },
  { x: 0.68, y: 0.50, role: 'FW' },
];
export const FORMATION_AWAY = [
  { x: 0.95, y: 0.50, role: 'GK' },
  { x: 0.76, y: 0.28, role: 'DF' },
  { x: 0.70, y: 0.72, role: 'DF' },
  { x: 0.48, y: 0.50, role: 'MF' },
  { x: 0.32, y: 0.50, role: 'FW' },
];

export const SHOT_SCENES = ['kickoff', 'attack', 'goal', 'fulltime'];
