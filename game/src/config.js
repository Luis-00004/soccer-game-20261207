// Lantern Cup — every tunable number of the game in one place: the pitch, the teams,
// the players, the ball, the match and the feel. Nothing here reads the network or the
// clock; the simulation is a pure function of these numbers and the seeded random stream.
export const VIEW = { width: 1280, height: 800 };

export const PITCH = {
  x: 140,
  y: 130,
  width: 1000,
  height: 540,
  goalMouth: 150,
  goalDepth: 34,
};

export const MATCH = {
  /** A match lasts two minutes of play. */
  lengthSeconds: 120,
  /** How long the GOAL banner holds the game after the ball crosses the line. */
  goalBannerSeconds: 1.7,
  /** How long the kickoff freeze lasts before play resumes after a goal. */
  kickoffFreezeSeconds: 0.7,
};

export const STEP = 1 / 60;

export const PLAYER = {
  radius: 13,
  /** Top speed of an outfield player at full stamina, pixels per second. */
  speed: 212,
  sprintSpeed: 302,
  /** A goalkeeper is slower out of his box and quicker across it. */
  keeperSpeed: 238,
  /** How fast a player gets up to speed. */
  accel: 1500,
  /** Carrying the ball costs a little pace. */
  dribbleFactor: 0.93,
  /** Stamina: 100 at kickoff, spent by sprinting, back when you ease off. */
  staminaMax: 100,
  sprintDrain: 26,
  staminaRegen: 15,
  idleRegen: 22,
  /** Below this stamina a player runs at tiredSpeed. */
  tiredAt: 22,
  tiredSpeed: 168,
  /** How close a player must be to take a loose ball. */
  pickupRadius: 24,
  /** How soon after losing the ball a player may take it again. */
  pickupCooldown: 0.25,
};

export const BALL = {
  radius: 8,
  /** Sliding friction: the ball keeps this share of its speed each second. */
  friction: 0.42,
  maxSpeed: 920,
  /** A pass leaves the foot at this speed, faster for longer passes, capped. */
  passSpeed: 430,
  passSpeedMax: 640,
  /** A shot leaves the foot at this speed, faster the closer the shooter. */
  shotSpeed: 760,
  shotSpeedMax: 880,
  /** A shot rises: vertical speed at the kick, pixels per second. */
  shotRise: 170,
  gravity: 520,
  /** A ball higher than this over the goal line is over the bar, not a goal. */
  barHeight: 64,
  /** A tackle knocks the ball loose at this speed. */
  tacklePop: 260,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember FC',
    short: 'EMB',
    shirt: '#ff7a1a',
    shirtDark: '#c85a08',
    shorts: '#20242e',
    socks: '#ff7a1a',
    /** Home attacks the right-hand goal. */
    attack: 1,
  },
  away: {
    key: 'away',
    name: 'Tide FC',
    short: 'TID',
    shirt: '#17b6c9',
    shirtDark: '#0d7f8f',
    shorts: '#20242e',
    socks: '#17b6c9',
    /** Away attacks the left-hand goal. */
    attack: -1,
  },
};

/** Formation spots as fractions of the pitch, from the team's own goal outward. */
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.27, y: 0.26 },
  { role: 'DF', x: 0.27, y: 0.74 },
  { role: 'MF', x: 0.47, y: 0.5 },
  { role: 'FW', x: 0.63, y: 0.5 },
];

export const SHIRT_NUMBERS = [1, 4, 5, 8, 9];

export const CROWD = {
  /** Dots of crowd per stand side, placed once at world creation. */
  perSide: 150,
  colors: ['#ffd166', '#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#a8dadc', '#e63946', '#fefae0'],
};

/** Colours of the night scene: stands, floodlights, pitch stripes, lines. */
export const COLORS = {
  stands: '#0c1424',
  standEdge: '#1b2a44',
  stripeA: '#2f9e44',
  stripeB: '#2a8f3e',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  net: 'rgba(255,255,255,0.75)',
  hudPanel: 'rgba(10,16,30,0.88)',
  hudText: '#f4f1de',
  hudMuted: '#9fb2c8',
  banner: '#ffd166',
};
