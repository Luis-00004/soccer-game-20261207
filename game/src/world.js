// The match state: two teams of five, a ball, a clock, a phase. This file creates the
// world, puts the players on their kickoff spots and moves the match from phase to phase
// (title, play, goal banner, full time). It never draws and never reads input; the loop in
// main.js drives it through physics and ai.
import { BALL, CROWD, FORMATION, MATCH, PITCH, PLAYER, SHIRT_NUMBERS, TEAMS } from './config.js';
import { makeRng, pick, range } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_END = 'end';

/** The centre of the goal a team attacks (the far goal line's mouth centre). */
export function attackGoal(team) {
  const gx = team.attack === 1 ? PITCH.x + PITCH.width : PITCH.x;
  return { x: gx, y: PITCH.y + PITCH.height / 2 };
}

/** The centre of the goal a team defends. */
export function ownGoal(team) {
  const gx = team.attack === 1 ? PITCH.x : PITCH.x + PITCH.width;
  return { x: gx, y: PITCH.y + PITCH.height / 2 };
}

/** One player: position, velocity, facing, stamina, role and team. */
function makePlayer(team, index, x, y) {
  return {
    id: `${team.key}-${index}`,
    team: team.key,
    role: FORMATION[index].role,
    number: SHIRT_NUMBERS[index],
    x,
    y,
    vx: 0,
    vy: 0,
    face: team.attack,
    faceY: 0,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    tackleCooldown: 0,
    pickupCooldown: 0,
    /** Seconds until this player may pass again; stops pass ping-pong. */
    passCooldown: 0,
    /** Seconds until this player may shoot again; stops a shot every step. */
    shootCooldown: 0,
    // Where the AI last wanted this player to go; the render draws nothing from it.
    targetX: x,
    targetY: y,
  };
}

/** The crowd: dots with a fixed seat, colour and jump phase, set once per world. */
function makeCrowd(rng) {
  const dots = [];
  const sides = [
    { x0: PITCH.x - 92, x1: PITCH.x + PITCH.width + 92, y0: 22, y1: PITCH.y - 34 },
    { x0: PITCH.x - 92, x1: PITCH.x + PITCH.width + 92, y0: PITCH.y + PITCH.height + 26, y1: 788 },
    { x0: 18, x1: PITCH.x - 46, y0: PITCH.y - 20, y1: PITCH.y + PITCH.height + 20 },
    { x0: PITCH.x + PITCH.width + 46, x1: 1262, y0: PITCH.y - 20, y1: PITCH.y + PITCH.height + 20 },
  ];
  for (const side of sides) {
    for (let i = 0; i < CROWD.perSide; i++) {
      dots.push({
        x: range(rng, side.x0, side.x1),
        y: range(rng, side.y0, side.y1),
        color: pick(rng, CROWD.colors),
        phase: range(rng, 0, Math.PI * 2),
        size: range(rng, 2.2, 4.2),
      });
    }
  }
  return dots;
}

/** A fresh world for a seed: teams in formation, ball at the centre spot, clock full. */
export function createWorld(seed = 1) {
  const rng = makeRng(seed);
  const state = {
    seed,
    rng,
    tick: 0,
    phase: PHASE_TITLE,
    clock: MATCH.lengthSeconds,
    scoreHome: 0,
    scoreAway: 0,
    players: [],
    ball: {
      x: PITCH.x + PITCH.width / 2,
      y: PITCH.y + PITCH.height / 2,
      z: 0,
      vz: 0,
      vx: 0,
      vy: 0,
      owner: null,
      lastTouch: null,
      /** The tick the current owner took the ball; carriers hold it a beat before passing. */
      ownerSinceTick: 0,
      /** The player a pass is meant for; only they may trap a fast ball. */
      intended: null,
    },
    controlledId: 'home-4',
    /** Seconds since the controlled player last switched; keeps control steady. */
    controlHold: 0,
    /** The goal banner: null, or { team, secondsLeft }. */
    banner: null,
    /** Seconds of kickoff freeze left before play resumes. */
    kickoffFreeze: 0,
    /** Who kicks off next: 'home' or 'away'. */
    kickoffTeam: 'home',
    /** Crowd excitement 0..1: jumps to 1 on a goal and fades. */
    excitement: 0.25,
    crowd: [],
    events: [],
    /** The last result line, for the full-time screen. */
    result: '',
    muted: false,
  };
  state.crowd = makeCrowd(rng);
  resetPositions(state, 'home');
  return state;
}

/** Put both teams on their kickoff spots; `kickoffTeam` takes the ball at the centre. */
export function resetPositions(state, kickoffTeam) {
  state.players = [];
  for (const team of [TEAMS.home, TEAMS.away]) {
    for (let i = 0; i < FORMATION.length; i++) {
      const spot = FORMATION[i];
      // Formation x is measured from the team's own goal; flip it for the away side.
      const fx = team.attack === 1 ? spot.x : 1 - spot.x;
      const x = PITCH.x + fx * PITCH.width;
      const y = PITCH.y + spot.y * PITCH.height;
      state.players.push(makePlayer(team, i, x, y));
    }
  }
  const cx = PITCH.x + PITCH.width / 2;
  const cy = PITCH.y + PITCH.height / 2;
  const ball = state.ball;
  ball.x = cx;
  ball.y = cy;
  ball.z = 0;
  ball.vz = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.lastTouch = null;
  const kicker = state.players.find((p) => p.team === kickoffTeam && p.role === 'MF');
  ball.owner = kicker ? kicker.id : null;
  ball.intended = null;
  if (kicker) {
    kicker.x = cx - (kickoffTeam === 'home' ? 14 : -14);
    kicker.y = cy;
  }
  // Kickoff grace: the team not kicking off starts a step deeper, away from the centre
  // spot, so the kicker is not stripped in the first second — as in real soccer, where
  // they wait outside the circle.
  for (const p of state.players) {
    if (p.team === kickoffTeam) continue;
    const shifted = p.x < cx ? p.x - 70 : p.x + 70;
    p.x = Math.max(PITCH.x + 30, Math.min(PITCH.x + PITCH.width - 30, shifted));
  }
  state.kickoffTeam = kickoffTeam;
  state.controlledId = kickoffTeam === 'home' ? 'home-4' : 'home-3';
  state.controlHold = 0;
}

/** The player with an id, or null. */
export function playerById(state, id) {
  if (id === null) return null;
  return state.players.find((p) => p.id === id) ?? null;
}

/** The players of one team. */
export function teamPlayers(state, teamKey) {
  return state.players.filter((p) => p.team === teamKey);
}

/** The ball's owner as a player, or null when the ball is loose. */
export function ballOwner(state) {
  return playerById(state, state.ball.owner);
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A goal was scored by `teamKey`: update the score, raise the banner, excite the crowd. */
export function registerGoal(state, teamKey) {
  if (teamKey === 'home') state.scoreHome += 1;
  else state.scoreAway += 1;
  state.phase = PHASE_GOAL;
  state.banner = { team: teamKey, secondsLeft: MATCH.goalBannerSeconds };
  state.excitement = 1;
  state.ball.owner = null;
  state.ball.intended = null;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.events.push({ type: 'goal', team: teamKey });
}

/** The goal banner has run out: back to kickoff spots, conceding team kicks off. */
export function afterGoal(state) {
  const conceding = state.banner && state.banner.team === 'home' ? 'away' : 'home';
  state.banner = null;
  resetPositions(state, conceding);
  state.kickoffFreeze = MATCH.kickoffFreezeSeconds;
  state.phase = PHASE_PLAY;
}

/** Tick the match clock down; at zero the match ends and the result line is set. */
export function updateClock(state, dt) {
  if (state.phase !== PHASE_PLAY) return;
  if (state.kickoffFreeze > 0) return;
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    state.phase = PHASE_END;
    const h = state.scoreHome;
    const a = state.scoreAway;
    state.result =
      h > a ? `EMBER WIN ${h}–${a}` : a > h ? `TIDE WIN ${a}–${h}` : `DRAW ${h}–${h}`;
    state.events.push({ type: 'fulltime' });
  }
}

/** The clock as M:SS. */
export function clockText(state) {
  const total = Math.max(0, Math.ceil(state.clock));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/** Kick the match off from the title screen. */
export function kickOff(state) {
  if (state.phase !== PHASE_TITLE) return;
  state.phase = PHASE_PLAY;
  state.events.push({ type: 'kickoff' });
}

/** Start a fresh match with the same seed. */
export function restartMatch(state) {
  state.scoreHome = 0;
  state.scoreAway = 0;
  state.clock = MATCH.lengthSeconds;
  state.banner = null;
  state.excitement = 0.25;
  state.result = '';
  resetPositions(state, 'home');
  state.phase = PHASE_PLAY;
  state.events.push({ type: 'kickoff' });
}
