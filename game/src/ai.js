// The brains: where every player who is not the human's runs, when they pass or shoot,
// and when they press. The away team is always AI; the home team's off-ball players are
// AI too; the human's player follows the keyboard, or this same brain when the screenshots
// autopilot drives. Every choice reads the seeded stream, never the wall clock.
import { PITCH, PLAYER } from './config.js';
import { attackGoal, ballOwner, dist, ownGoal, playerById, teamPlayers } from './world.js';
import { choosePassTarget } from './actions.js';
import { clamp } from './physics.js';

/** The nearest opponent to a point. */
function nearestFoe(state, teamKey, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const foe of teamPlayers(state, teamKey === 'home' ? 'away' : 'home')) {
    const d = dist(foe.x, foe.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = foe;
    }
  }
  return { player: best, distance: bestD };
}

/** The spot a player holds in formation, shifted toward the ball when their team attacks. */
function supportSpot(state, player, attacking) {
  const goal = ownGoal({ attack: player.team === 'home' ? 1 : -1 });
  const attack = attackGoal({ attack: player.team === 'home' ? 1 : -1 });
  const ball = state.ball;
  // Base: the formation spot, rebuilt from the role and the team's direction.
  const fx = player.team === 'home' ? 1 : -1;
  const baseXByRole = { GK: 0.05, DF: 0.28, MF: 0.48, FW: 0.64 }[player.role];
  const baseYByRole = { GK: 0.5, DF: player.number === 4 ? 0.26 : 0.74, MF: 0.5, FW: 0.5 }[player.role];
  const bx = PITCH.x + (player.team === 'home' ? baseXByRole : 1 - baseXByRole) * PITCH.width;
  const by = PITCH.y + baseYByRole * PITCH.height;
  if (!attacking) {
    // Defending: drop goal-side of the ball, between it and our goal.
    const gx = goal.x + (ball.x - goal.x) * 0.42;
    const gy = goal.y + (ball.y - goal.y) * 0.42;
    return { x: bx * 0.55 + gx * 0.45, y: by * 0.55 + gy * 0.45 };
  }
  // Attacking: push up the pitch, spread wide, and lean toward the ball.
  const push = player.role === 'FW' ? 0.16 : player.role === 'MF' ? 0.1 : 0.04;
  return {
    x: clamp(bx + fx * push * PITCH.width * 0.5 + (ball.x - bx) * 0.22, PITCH.x + 30, PITCH.x + PITCH.width - 30),
    y: clamp(by + (ball.y - by) * 0.18, PITCH.y + 30, PITCH.y + PITCH.height - 30),
  };
}

/** What the ball carrier does: dribble, pass under pressure, shoot in range. */
function carrierIntent(state, player) {
  const ball = state.ball;
  const goal = attackGoal({ attack: player.team === 'home' ? 1 : -1 });
  const goalDist = dist(ball.x, ball.y, goal.x, goal.y);
  const foe = nearestFoe(state, player.team, player.x, player.y);
  const intent = { tx: goal.x, ty: goal.y, sprint: false, pass: false, shoot: false, shootX: 0, shootY: 0, tackle: false };
  // In range with a sight of goal: shoot at a corner, low and hard — in the box, the shot
  // comes before the pass. Only once the carrier has settled on the ball, and not twice
  // in a row.
  if (goalDist < 320 && player.shootCooldown <= 0 && state.tick - state.ball.ownerSinceTick > 21) {
    const nearPost = goal.y - PITCH.goalMouth / 2 + 18;
    const farPost = goal.y + PITCH.goalMouth / 2 - 18;
    const aimY = state.rng() < 0.5 ? nearPost : farPost;
    const open = Math.abs(ball.y - aimY) < PITCH.goalMouth;
    if (open && state.rng() < (goalDist < 210 ? 0.6 : 0.35)) {
      intent.shoot = true;
      intent.shootX = goal.x;
      intent.shootY = aimY + (state.rng() - 0.5) * 24;
      return intent;
    }
  }
  // A defender breathing down the neck: pass to the open teammate — but only once the
  // carrier has held the ball a beat, and not twice in a row.
  if (foe.distance < 38 && player.passCooldown <= 0 && state.tick - state.ball.ownerSinceTick > 21) {
    const target = choosePassTarget(state, player);
    if (target && state.rng() < 0.8) {
      intent.pass = true;
      return intent;
    }
  }
  // Otherwise dribble at goal, steering around the nearest defender.
  let tx = goal.x;
  let ty = goal.y;
  if (foe.player && foe.distance < 90) {
    const away = Math.atan2(player.y - foe.player.y, player.x - foe.player.x);
    tx = player.x + Math.cos(away) * 90 + (goal.x - player.x) * 0.4;
    ty = player.y + Math.sin(away) * 90 + (goal.y - player.y) * 0.4;
  }
  intent.tx = clamp(tx, PITCH.x + 20, PITCH.x + PITCH.width - 20);
  intent.ty = clamp(ty, PITCH.y + 20, PITCH.y + PITCH.height - 20);
  intent.sprint = foe.distance < 70 && player.stamina > 30;
  return intent;
}

/** What a defender does: the nearest presses, the next cuts the lane, the rest mark. */
function defenderIntent(state, player, presser) {
  const ball = state.ball;
  const goal = ownGoal({ attack: player.team === 'home' ? 1 : -1 });
  const intent = { tx: player.x, ty: player.y, sprint: false, pass: false, shoot: false, shootX: 0, shootY: 0, tackle: false };
  if (player.role === 'GK') return keeperIntent(state, player);
  if (presser && presser.id === player.id) {
    intent.tx = ball.x;
    intent.ty = ball.y;
    intent.sprint = dist(player.x, player.y, ball.x, ball.y) > 120 && player.stamina > 25;
    if (dist(player.x, player.y, ball.x, ball.y) < PLAYER.radius * 2 + 14) intent.tackle = true;
    return intent;
  }
  // Second defender: stand goal-side of the ball, cutting the lane to goal.
  const mates = teamPlayers(state, player.team).filter((p) => p.role !== 'GK');
  const sorted = [...mates].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  if (sorted[1] && sorted[1].id === player.id) {
    intent.tx = goal.x + (ball.x - goal.x) * 0.35;
    intent.ty = goal.y + (ball.y - goal.y) * 0.35;
    return intent;
  }
  // The rest mark their man, goal-side of them.
  const foes = teamPlayers(state, player.team === 'home' ? 'away' : 'home')
    .filter((f) => f.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, player.x, player.y) - dist(b.x, b.y, player.x, player.y));
  const mark = foes[0];
  if (mark) {
    intent.tx = mark.x + (goal.x - mark.x) * 0.16;
    intent.ty = mark.y + (goal.y - mark.y) * 0.16;
  } else {
    const spot = supportSpot(state, player, false);
    intent.tx = spot.x;
    intent.ty = spot.y;
  }
  return intent;
}

/** The goalkeeper: hold the arc, track the ball, dive at a fast shot. */
function keeperIntent(state, player) {
  const ball = state.ball;
  const goal = ownGoal({ attack: player.team === 'home' ? 1 : -1 });
  const dir = player.team === 'home' ? 1 : -1;
  const intent = { tx: player.x, ty: player.y, sprint: false, pass: false, shoot: false, shootX: 0, shootY: 0, tackle: false };
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const towardGoal = (goal.x - ball.x) * ball.vx > 0;
  const nearLine = Math.abs(ball.x - goal.x) < 150;
  const closing = ball.owner === null && ballSpeed > 260 && towardGoal && nearLine;
  if (closing) {
    // The ball is flying at goal: meet it.
    const toGoal = (ball.x - goal.x) * dir > 0;
    if (toGoal && dist(player.x, player.y, ball.x, ball.y) < 190) {
      intent.tx = ball.x;
      intent.ty = ball.y;
      intent.sprint = true;
      return intent;
    }
  }
  // Otherwise stand on the arc, level with the ball, a step off the line.
  const top = PITCH.y + PITCH.height / 2 - PITCH.goalMouth / 2 + 14;
  const bottom = PITCH.y + PITCH.height / 2 + PITCH.goalMouth / 2 - 14;
  intent.tx = goal.x + dir * 30;
  intent.ty = clamp(ball.y, top, bottom);
  return intent;
}

/**
 * Decide every player's intent for this step. `human` is the human's intent for the
 * controlled player (null when the autopilot drives, as in the screenshots): movement
 * target, sprint, pass, shoot and tackle. Returns a Map from player id to intent.
 */
export function decideIntents(state, human) {
  const intents = new Map();
  const owner = ballOwner(state);
  const ownerTeam = owner ? owner.team : null;
  const controlled = playerById(state, state.controlledId);
  // Who presses: the closest outfield defender to the ball on each side.
  const presser = {};
  for (const teamKey of ['home', 'away']) {
    const defenders = teamPlayers(state, teamKey)
      .filter((p) => p.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, state.ball.x, state.ball.y) - dist(b.x, b.y, state.ball.x, state.ball.y));
    presser[teamKey] = defenders[0] ?? null;
  }
  for (const player of state.players) {
    if (controlled && player.id === controlled.id && human) {
      intents.set(player.id, human);
      continue;
    }
    if (owner && owner.id === player.id) {
      intents.set(player.id, carrierIntent(state, player));
      continue;
    }
    if (ownerTeam === player.team) {
      const spot = supportSpot(state, player, true);
      intents.set(player.id, { tx: spot.x, ty: spot.y, sprint: false, pass: false, shoot: false, shootX: 0, shootY: 0, tackle: false });
      continue;
    }
    intents.set(player.id, defenderIntent(state, player, presser[player.team]));
  }
  return intents;
}

/**
 * The autopilot's intent for the controlled player: the same brain the AI uses, so the
 * screenshot scenes play the real game with no human at the keys.
 */
export function autopilotIntent(state) {
  const controlled = playerById(state, state.controlledId);
  if (!controlled) return null;
  const owner = ballOwner(state);
  if (owner && owner.id === controlled.id) return carrierIntent(state, controlled);
  if (owner && owner.team === 'home') {
    const spot = supportSpot(state, controlled, true);
    return { tx: spot.x, ty: spot.y, sprint: false, pass: false, shoot: false, shootX: 0, shootY: 0, tackle: false };
  }
  const defenders = teamPlayers(state, 'home')
    .filter((p) => p.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, state.ball.x, state.ball.y) - dist(b.x, b.y, state.ball.x, state.ball.y));
  return defenderIntent(state, controlled, defenders[0] ?? null);
}

/**
 * Who the human controls: the home outfield player with the ball, or the one nearest it
 * when the ball is loose or away's. Control holds briefly after a pass so it never
 * flickers mid-move. Goalkeepers are never controlled.
 */
export function switchControl(state) {
  if (state.controlHold > 0) return;
  const owner = ballOwner(state);
  const outfield = state.players.filter((p) => p.team === 'home' && p.role !== 'GK');
  let next = null;
  if (owner && owner.team === 'home' && owner.role !== 'GK') {
    next = owner;
  } else {
    let bestD = Infinity;
    for (const p of outfield) {
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        next = p;
      }
    }
  }
  if (next && next.id !== state.controlledId) state.controlledId = next.id;
}
