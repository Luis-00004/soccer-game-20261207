// The ball and the bodies: how a player accelerates toward a target, how the ball slides
// and bounces, how a loose ball is picked up and how a goal is spotted. Pure motion —
// decisions about passing and shooting live in actions.js, decisions about where to run
// live in ai.js.
import { BALL, PITCH, PLAYER } from './config.js';
import { ballOwner, dist, ownGoal, playerById, registerGoal } from './world.js';

/** Clamp a value into [min, max]. */
export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/**
 * Accelerate a player toward a target point at up to `speed`, with a fixed acceleration so
 * movement feels weighty rather than instant. Returns nothing; the player is moved in place.
 */
export function movePlayerToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    player.vx *= Math.max(0, 1 - 8 * dt);
    player.vy *= Math.max(0, 1 - 8 * dt);
    return;
  }
  const wantX = (dx / d) * speed;
  const wantY = (dy / d) * speed;
  const ax = clamp(wantX - player.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
  const ay = clamp(wantY - player.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
  player.vx += ax;
  player.vy += ay;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (Math.hypot(player.vx, player.vy) > 12) {
    player.face = player.vx / Math.hypot(player.vx, player.vy);
    player.faceY = player.vy / Math.hypot(player.vx, player.vy);
  }
  keepOnPitch(player);
}

/** Keep a player inside the pitch, with a soft stop at the line. */
export function keepOnPitch(player) {
  const r = PLAYER.radius;
  if (player.x < PITCH.x + r) {
    player.x = PITCH.x + r;
    if (player.vx < 0) player.vx = 0;
  }
  if (player.x > PITCH.x + PITCH.width - r) {
    player.x = PITCH.x + PITCH.width - r;
    if (player.vx > 0) player.vx = 0;
  }
  if (player.y < PITCH.y + r) {
    player.y = PITCH.y + r;
    if (player.vy < 0) player.vy = 0;
  }
  if (player.y > PITCH.y + PITCH.height - r) {
    player.y = PITCH.y + PITCH.height - r;
    if (player.vy > 0) player.vy = 0;
  }
}

/** Two players may not overlap: push them apart along the line between them. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/** The ball rides with its owner, a step ahead of the run. */
export function carryBall(state) {
  const owner = ballOwner(state);
  if (!owner) return;
  const ball = state.ball;
  const fx = owner.face;
  const fy = owner.faceY;
  ball.x = owner.x + fx * (PLAYER.radius + BALL.radius + 2);
  ball.y = owner.y + fy * (PLAYER.radius + BALL.radius + 2);
  ball.z = 0;
  ball.vz = 0;
  ball.vx = owner.vx;
  ball.vy = owner.vy;
}

/** Step the loose ball: slide, rise and fall, bounce off the street walls, spot a goal. */
export function stepBall(state, dt) {
  const ball = state.ball;
  if (ball.owner !== null) return;
  ball.vx *= Math.pow(BALL.friction, dt);
  ball.vy *= Math.pow(BALL.friction, dt);
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // The shot rises, then gravity brings it back down.
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const top = PITCH.y + PITCH.height / 2 - PITCH.goalMouth / 2;
  const bottom = PITCH.y + PITCH.height / 2 + PITCH.goalMouth / 2;
  const r = BALL.radius;
  // Goal mouths: the ball crosses the line between the posts, under the bar.
  if (ball.x - r <= PITCH.x && ball.y > top && ball.y < bottom && ball.z < BALL.barHeight) {
    registerGoal(state, 'away');
    return;
  }
  if (ball.x + r >= PITCH.x + PITCH.width && ball.y > top && ball.y < bottom && ball.z < BALL.barHeight) {
    registerGoal(state, 'home');
    return;
  }
  // Everywhere else the street walls keep the ball in play.
  if (ball.x < PITCH.x + r) {
    ball.x = PITCH.x + r;
    ball.vx = Math.abs(ball.vx) * 0.62;
  }
  if (ball.x > PITCH.x + PITCH.width - r) {
    ball.x = PITCH.x + PITCH.width - r;
    ball.vx = -Math.abs(ball.vx) * 0.62;
  }
  if (ball.y < PITCH.y + r) {
    ball.y = PITCH.y + r;
    ball.vy = Math.abs(ball.vy) * 0.62;
  }
  if (ball.y > PITCH.y + PITCH.height - r) {
    ball.y = PITCH.y + PITCH.height - r;
    ball.vy = -Math.abs(ball.vy) * 0.62;
  }
}

/** A loose ball close to a player is theirs (unless they just lost it). A fast ball can
 * only be trapped by the player a pass was meant for; anyone else must wait until it
 * slows down, so a shot flying through the box is not caught like a pass. */
export function tryPickup(state, dt) {
  const ball = state.ball;
  if (ball.owner !== null) return;
  for (const p of state.players) p.pickupCooldown = Math.max(0, p.pickupCooldown - dt);
  const speed = Math.hypot(ball.vx, ball.vy);
  // The slowest ball is the fairest: the nearest eligible player takes it.
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.pickupCooldown > 0) continue;
    if (speed >= 380 && ball.intended !== p.id) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < PLAYER.pickupRadius && d < bestD) {
      best = p;
      bestD = d;
    }
  }
  if (best !== null) {
    ball.owner = best.id;
    ball.lastTouch = best.id;
    ball.intended = null;
    ball.vx = 0;
    ball.vy = 0;
    best.face = best.x < ball.x ? 1 : -1;
  }
}

/**
 * A tackle: the tackler lunges at the carrier. From the front or side it usually wins the
 * ball cleanly; from behind, or on a mistimed lunge, it only knocks the ball loose and
 * both players need a beat to recover. Either way the tackler rests after: no spamming.
 */
export function tryTackle(state, tackler) {
  const ball = state.ball;
  const carrier = ballOwner(state);
  if (!carrier || carrier.team === tackler.team) return false;
  if (tackler.tackleCooldown > 0) return false;
  tackler.tackleCooldown = 1.6;
  if (dist(tackler.x, tackler.y, carrier.x, carrier.y) > PLAYER.radius * 2 + 12) return false;
  const dx = carrier.x - tackler.x;
  const dy = carrier.y - tackler.y;
  const d = Math.hypot(dx, dy) || 1;
  // Facing the carrier (dot of tackler's run direction and the line to the carrier).
  const facing = (tackler.vx * dx + tackler.vy * dy) / (Math.hypot(tackler.vx, tackler.vy) || 1) / d;
  // A tackle from behind the carrier's run is a foul in spirit and a weak tackle here:
  // it never wins the ball clean, and half the time it whiffs entirely.
  const carrierSpeed = Math.hypot(carrier.vx, carrier.vy);
  const behind =
    carrierSpeed > 60 &&
    (carrier.vx * -dx + carrier.vy * -dy) / carrierSpeed / d < -0.4;
  if (behind && state.rng() > 0.35) {
    state.events.push({ type: 'tackle-loose', team: tackler.team });
    return false;
  }
  const clean = facing > 0.25 && !behind && state.rng() < 0.65;
  if (clean) {
    // Won it: the ball is the tackler's at once.
    ball.owner = tackler.id;
    ball.lastTouch = tackler.id;
    ball.vx = 0;
    ball.vy = 0;
    carrier.pickupCooldown = PLAYER.pickupCooldown;
    state.events.push({ type: 'tackle', team: tackler.team });
    return true;
  }
  // Only knocked loose: the ball pops out and both players recover for a beat.
  ball.owner = null;
  ball.lastTouch = tackler.id;
  ball.intended = null;
  const popAngle = Math.atan2(dy, dx) + (state.rng() - 0.5) * 1.2;
  ball.vx = Math.cos(popAngle) * BALL.tacklePop;
  ball.vy = Math.sin(popAngle) * BALL.tacklePop;
  ball.x = carrier.x + Math.cos(popAngle) * (PLAYER.radius + BALL.radius + 4);
  ball.y = carrier.y + Math.sin(popAngle) * (PLAYER.radius + BALL.radius + 4);
  carrier.pickupCooldown = 0.35;
  tackler.pickupCooldown = 0.35;
  state.events.push({ type: 'tackle-loose', team: tackler.team });
  return true;
}

/**
 * A goalkeeper's save: a fast ball flying at the goal, close to the line, is parried away
 * from it. A ball travelling across the box or away from goal is not a shot, and a shot
 * placed tight to a post beats the keeper more often than one down the middle.
 */
export function tryKeeperSave(state, keeper) {
  const ball = state.ball;
  if (ball.owner !== null) return false;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 300) return false;
  if (dist(keeper.x, keeper.y, ball.x, ball.y) > PLAYER.radius + BALL.radius + 8) return false;
  const goal = ownGoal({ attack: keeper.team === 'home' ? 1 : -1 });
  // Only a ball travelling at the goal, already close to the line, is a shot to save.
  const towardGoal = (goal.x - ball.x) * ball.vx > 0;
  const nearLine = Math.abs(ball.x - goal.x) < 170;
  if (!towardGoal || !nearLine) return false;
  // Placement: a shot tight to the post beats the keeper far more often than a central one.
  const top = PITCH.y + PITCH.height / 2 - PITCH.goalMouth / 2;
  const bottom = PITCH.y + PITCH.height / 2 + PITCH.goalMouth / 2;
  const distToPost = Math.min(Math.abs(ball.y - top), Math.abs(ball.y - bottom));
  const central = distToPost / (PITCH.goalMouth / 2);
  const saveChance = 0.35 + 0.5 * central;
  if (state.rng() > saveChance) return false;
  // Parry outward, away from the goal the keeper defends, with a seeded spread.
  const away = Math.atan2(keeper.y - goal.y, keeper.x - goal.x) + (state.rng() - 0.5) * 0.9;
  ball.vx = Math.cos(away) * Math.max(300, speed * 0.55);
  ball.vy = Math.sin(away) * Math.max(300, speed * 0.55);
  ball.z = Math.max(ball.z, 6);
  keeper.pickupCooldown = 0.4;
  state.events.push({ type: 'save', team: keeper.team });
  return true;
}

/** Cool the tackle timers down. */
export function coolTackles(state, dt) {
  for (const p of state.players) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
}
